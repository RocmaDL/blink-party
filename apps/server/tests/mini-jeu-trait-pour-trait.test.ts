// Tests du mini-jeu « Trait pour trait ».
// 1. Les essais rangés par famille (docs/mini-jeux/normes.md) ; le banc commun y ajoute conformité, bots, rythme, écrans.
// 2. La feuille, les mots, le jugement des réponses, les dessins des bots, le tirage de la soirée, puis 200 parties de bots.
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  decoderPoints,
  encoderPoints,
  lireSouvenirDessin,
  ID_TRAIT_POUR_TRAIT,
  TRAIT_POINTS_MAX,
  TRAIT_TRAITS_MAX,
  type MessageTrait,
  type Souvenir,
  type VueTelephoneTrait,
  type VueTeleTrait,
} from "@blink/shared";
import type { ContexteMiniJeu, ModuleMiniJeu } from "../src/mini-jeux/contrat.js";
import { DESSINS, tracer } from "../src/mini-jeux/trait-pour-trait-dessins.js";
import { Feuille } from "../src/mini-jeux/trait-pour-trait-feuille.js";
import { compacter, juger, MOTS, type MotTrait } from "../src/mini-jeux/trait-pour-trait-mots.js";
import { creerTirage } from "../src/mini-jeux/trait-pour-trait-tirage.js";
import { traitPourTrait } from "../src/mini-jeux/trait-pour-trait.js";
import { VUE_MAX_OCTETS } from "../src/mini-jeux/verification.js";
import { Alea } from "../src/moteur/alea.js";
import { avancerJusqua } from "./aides.js";
import { bancMiniJeu } from "./aides-mini-jeu.js";
import { dossierEcrans } from "./conformite/ecrans.js";
import { PartieEssai, verifierMiniJeu } from "./conformite/verifier.js";

type Tele<M extends string> = Extract<VueTeleTrait, { mode: M }>;
type Tel<E extends VueTelephoneTrait["etape"]> = Extract<VueTelephoneTrait, { etape: E }>;

type Mode = "choix" | "dessin" | "revelation" | "passe";
const tele = <M extends Mode>(p: PartieEssai): Tele<M> => p.vue<Tele<M>>("tele");
const mode = (p: PartieEssai): string | undefined => (p.vue("tele") as { mode?: string }).mode;
const jusqua = (p: PartieEssai, m: Mode): void => p.jusqua(() => mode(p) === m, `le mode « ${m} »`);
const dessinateur = (p: PartieEssai): string => tele<"dessin">(p).dessinateurId;
const chercheurs = (p: PartieEssai): string[] => p.joueurs.filter((id) => id !== dessinateur(p));
const tour = (p: PartieEssai): number => tele<"dessin">(p).tour;
const BOUT = [100, 100, 140, 160, 200, 180, 260, 150];
const portion = (id: number, points = BOUT, depuis = 0) => ({ id, couleur: 0, taille: 1, points: encoderPoints(points), depuis });
const envoyer = (p: PartieEssai, id: string, message: Record<string, unknown>): string | null => p.envoyer(id, { tour: tour(p), ...message });
const repondre = (p: PartieEssai, id: string, mot = p.reponse<string>()): string | null => envoyer(p, id, { mot });
/** Choisit un mot ; `trait` : pose aussi un premier trait. */
function commencer(p: PartieEssai, trait = true): void {
  jusqua(p, "choix");
  envoyer(p, dessinateur(p), { choix: 0 });
  if (trait) envoyer(p, dessinateur(p), { trait: portion(1) });
}
/** Tous choisissent et posent un trait, personne ne trouve. */
function sansTrouver(p: PartieEssai): void {
  while (p.etat.sousPhase === "jeu") {
    commencer(p);
    jusqua(p, "revelation");
    p.jusqua(() => mode(p) === "choix" || p.etat.sousPhase !== "jeu", "le dessin suivant");
  }
}
/** Un mot faux, montrable, sans rapport avec la réponse. */
const mauvais = (p: PartieEssai): string => ["XYLO", "WAGON", "BZZZZ"].find((m) => !m.includes(p.reponse<string>()) && juger(m, motDe(p)).montrable)!;
const motDe = (p: PartieEssai): MotTrait => MOTS.find((m) => m.formes[0] === p.reponse<string>())!;
const vuesTele = (p: PartieEssai) => p.vues.filter((v) => v.cible === "tele" && v.sousPhase === "jeu").map((v) => ({ a: v.a, vue: v.vue as Tele<Mode> }));
const revelations = (p: PartieEssai): Tele<"revelation">[] => vuesTele(p).flatMap(({ vue }) => (vue.mode === "revelation" ? [vue] : []));
const lettresVisibles = (cases: Tele<"dessin">["cases"]): number => cases.filter((c) => !c.separateur && c.lettre !== null).length;
const gainDe = (v: Tele<"revelation">, id: string): number => v.gains.find((g) => g.joueurId === id)!.gain;
/** Tout ce qu’une vue donne à lire : ses valeurs, sans les noms de champs ni les points du dessin. */
const lisible = (v: unknown): string => (v && typeof v === "object" ? Object.entries(v).flatMap(([cle, x]) => (cle === "traits" ? [] : [lisible(x)])).join("|") : String(v));

const ecrits = dossierEcrans(ID_TRAIT_POUR_TRAIT) !== null;

verifierMiniJeu<VueTelephoneTrait, string>(traitPourTrait, {
  parfait: ({ vue, reponse }): MessageTrait | null => {
    if (vue.etape === "choix" && vue.mots) return { tour: vue.tour, choix: 0 };
    if (vue.etape === "dessine" && vue.traits.length === 0) return { tour: vue.tour, trait: portion(1) };
    return vue.etape === "devine" && vue.trouve === null && reponse ? { tour: vue.tour, mot: reponse } : null;
  },

  // Le dessinateur voit son mot : sans lui, il ne saurait pas quoi dessiner. Personne d’autre.
  saitLaReponse: (vue) => vue.etape === "dessine",

  regle: {
    "ceux qui cherchent voient le dessin sur leur téléphone, le même qu’à la télé, jusqu’à ce qu’ils trouvent": (t) => {
      const p = t.partie(4);
      commencer(p);
      const [d, a, b] = [dessinateur(p), ...chercheurs(p)] as [string, string, string];
      for (const id of [2, 3]) envoyer(p, d, { trait: portion(id) });
      p.avancer(600);
      const dessin = tele<"dessin">(p).traits;
      expect(dessin).toHaveLength(3);
      for (const id of [a, b]) expect(p.vue<Tel<"devine">>(id).traits, id).toEqual(dessin);
      repondre(p, a);
      expect(p.vue<Tel<"devine">>(a).traits).toEqual([]);
      expect(p.vue<Tel<"devine">>(b).traits).toEqual(dessin);
    },
    "un joueur choisit parmi trois mots, dessine, et les autres trouvent : la révélation vient aussitôt": (t) => {
      const p = t.partie(4);
      const d = dessinateur(p);
      const { mots } = p.vue<Tel<"choix">>(d);
      expect(mots).toHaveLength(3);
      expect(new Set(mots).size).toBe(3);
      for (const id of chercheurs(p)) expect(p.vue<Tel<"choix">>(id).mots).toBeNull();
      expect(envoyer(p, d, { choix: 1 })).toBeNull();
      expect(p.vue<Tel<"dessine">>(d)).toMatchObject({ etape: "dessine", mot: mots![1]!, traits: [], trouves: 0, sur: 3 });
      expect(p.vue<Tel<"devine">>(chercheurs(p)[0]!)).toMatchObject({ etape: "devine", dernier: null, commence: false });
      envoyer(p, d, { trait: portion(1) });
      p.avancer(200);
      expect(tele<"dessin">(p).traits).toEqual([{ id: 1, couleur: 0, taille: 1, points: encoderPoints(BOUT) }]);
      const [a, b, c] = chercheurs(p) as [string, string, string];
      for (const [i, id] of [a, b].entries()) {
        p.avancer(1_000);
        expect(repondre(p, id)).toBeNull();
        expect(p.vue<Tel<"devine">>(id)).toMatchObject({ trouve: i + 1, dernier: { verdict: "juste" } });
        expect(p.vue<Tel<"dessine">>(d).trouves).toBe(i + 1);
        expect(mode(p)).toBe("dessin");
      }
      repondre(p, c);
      expect(tele<"revelation">(p)).toMatchObject({ mode: "revelation", mot: mots![1]! });
      p.avancer(5_000);
      expect(mode(p)).toBe("choix");
      expect(dessinateur(p)).not.toBe(d);
    },
    "personne ne choisit en une minute : ce joueur passe son tour, sans mot imposé, et le suivant prend le crayon": (t) => {
      const p = t.partie(5);
      const d = dessinateur(p);
      expect(p.vue<Tel<"choix">>(d).dureeMs).toBe(60_000);
      p.avancer(59_900);
      expect(mode(p)).toBe("choix");
      p.avancer(200);
      expect(tele<"passe">(p)).toMatchObject({ mode: "passe", dessinateurId: d, titre: "Dessin 1 sur 5" });
      for (const id of p.joueurs) expect(p.vue(id)).toMatchObject({ etape: "passe", dessinateurId: d });
      p.avancer(3_100);
      expect(tele<"choix">(p)).toMatchObject({ mode: "choix", titre: "Dessin 2 sur 5" });
      expect(dessinateur(p)).not.toBe(d);
      p.finir();
      expect(revelations(p)).toEqual([]);
    },
    "personne ne trouve en 90 s : le mot est montré, et personne ne gagne rien": (t) => {
      const p = t.partie(5);
      const { mots } = p.vue<Tel<"choix">>(dessinateur(p));
      commencer(p);
      expect(p.vue<Tel<"dessine">>(dessinateur(p)).mot).toBe(mots![0]!);
      const debut = p.maintenant;
      jusqua(p, "revelation");
      expect(p.maintenant - debut).toBeGreaterThan(89_800);
      expect(p.maintenant - debut).toBeLessThan(90_200);
      expect(tele<"revelation">(p).mot).toBe(mots![0]!);
      expect(tele<"revelation">(p).gains.map((g) => g.gain)).toEqual([0, 0, 0, 0, 0]);
      // Le même jeu, avec une réponse : elle rapporte.
      commencer(p);
      repondre(p, chercheurs(p)[0]!);
      jusqua(p, "revelation");
      expect(Math.max(...tele<"revelation">(p).gains.map((g) => g.gain))).toBeGreaterThan(90);
    },
    "une réponse fausse passe à la télé, une réponse à une lettre près est dite à ce joueur seul": (t) => {
      const p = t.partie(4);
      commencer(p);
      const [a, b] = chercheurs(p) as [string, string];
      const faux = mauvais(p);
      expect(repondre(p, a, faux)).toBeNull();
      expect(p.vue<Tel<"devine">>(a).dernier).toMatchObject({ mot: faux, verdict: "faux" });
      p.avancer(300);
      expect(tele<"dessin">(p).essais).toMatchObject([{ joueurId: a, mot: faux }]);
      const presque = `${p.reponse<string>()}QQ`.slice(0, p.reponse<string>().length + 1);
      if (p.reponse<string>().length >= 4) {
        repondre(p, a, presque);
        expect(p.vue<Tel<"devine">>(a).dernier).toMatchObject({ mot: presque, verdict: "presque" });
        p.avancer(300);
        expect(tele<"dessin">(p).essais).toHaveLength(1);
        expect(p.vue<Tel<"devine">>(b).dernier).toBeNull();
      }
    },
    "les lettres tombent au fil du temps : jamais plus de la moitié, jamais l’initiale avant la mi-temps, jamais deux fois la même s’il en reste d’autres": (t) => {
      for (let graine = 1; graine <= 12; graine++) {
        const p = t.partie(3, { graine });
        sansTrouver(p);
        for (const { a, vue } of vuesTele(p)) {
          if (vue.mode !== "dessin") continue;
          const part = 1 - (vue.finA - a) / vue.dureeMs;
          const lettres = vue.cases.filter((c) => !c.separateur);
          const vues = lettres.flatMap((c) => (c.lettre ? [c.lettre] : []));
          expect(vues.length).toBeLessThanOrEqual(lettres.length / 2);
          if (part < 0.249) expect(vues).toEqual([]);
          if (part < 0.499) expect(lettres[0]!.lettre).toBeNull();
          if (part > 0.9) expect(vues.length).toBe(Math.floor(lettres.length / 2));
          const mot = revelations(p).find((r) => r.tour === vue.tour)?.mot;
          if (mot) expect(new Set(vues).size).toBe(Math.min(vues.length, new Set(compacter(mot)).size));
        }
      }
    },
    "chacun dessine une fois et une seule, dans un ordre tiré au sort": (t) => {
      const premiers = new Set<string>();
      for (const n of [3, 4, 5, 8]) {
        for (const graine of [5, 6, 7]) {
          const p = t.partie(n, { humains: 0, graine });
          p.finir();
          const liste = revelations(p);
          expect(liste.map((v) => v.dessinateurId).sort(), `${n} joueurs`).toEqual([...p.joueurs].sort());
          expect(liste.map((v) => v.titre)).toEqual(p.joueurs.map((_, i) => `Dessin ${i + 1} sur ${n}`));
          premiers.add(liste[0]!.dessinateurId);
        }
      }
      expect(premiers.size).toBeGreaterThan(2);
    },
    "ni la télé, ni un téléphone ne donnent le moindre thème : seulement des cases et les lettres tombées": (t) => {
      const p = t.partie(4, { humains: 0 });
      p.finir();
      for (const v of p.vues) expect(JSON.stringify(v.vue), v.cible).not.toMatch(/th[eè]me|cat[eé]gorie/i);
      // Ce qui reste pour chercher : autant de cases que de lettres, chacun son tour.
      expect(revelations(p)).toHaveLength(4);
      for (const { tour, mot } of revelations(p)) {
        const cases = vuesTele(p).flatMap(({ vue }) => (vue.mode === "dessin" && vue.tour === tour ? [vue.cases] : [])).at(-1);
        expect(cases, mot).toHaveLength(mot.length);
        cases!.forEach((c, i) => expect(c.lettre === null || c.lettre === mot[i], mot).toBe(true));
      }
    },
    "l’essai : un seul dessin, trois mots faciles, tout en moins de 90 s, même si personne ne joue": (t) => {
      for (const n of [3, 5, 8]) {
        const p = t.partie(n, { entrainement: true });
        expect(tele<"choix">(p)).toMatchObject({ titre: "Dessin d’essai", essai: true, dureeMs: 25_000 });
        const { mots } = p.vue<Tel<"choix">>(dessinateur(p));
        for (const mot of mots!) expect(MOTS.find((m) => m.mot === mot)!.difficulte, mot).toBe(0);
        commencer(p);
        jusqua(p, "revelation");
        p.jusqua(() => p.etat.sousPhase !== "jeu", "la fin de l’essai");
        expect(revelations(p)).toHaveLength(1);
        expect(p.temps, `${n} joueurs`).toBeLessThanOrEqual(80_100);
        const muette = t.partie(n, { entrainement: true });
        muette.jusqua(() => muette.etat.sousPhase !== "jeu", "la fin de l’essai muet");
        expect(muette.temps).toBeLessThanOrEqual(30_000);
      }
    },
    "l’essai met le crayon dans la main d’une personne, pas d’un bot": (t) => {
      for (let graine = 1; graine <= 8; graine++) {
        const p = t.partie(5, { entrainement: true, humains: 1, graine });
        expect(p.etat.joueurs.find((j) => j.id === dessinateur(p))!.humain, `tirage ${graine}`).toBe(true);
      }
    },
  },

  score: {
    "une réponse vaut de 100 à 50 selon le temps ; le dessinateur gagne la moyenne de ceux qui cherchent": (t) => {
      const p = t.partie(4);
      commencer(p);
      const d = dessinateur(p);
      const [a, b, c] = chercheurs(p) as [string, string, string];
      const { dureeMs } = tele<"dessin">(p);
      repondre(p, a);
      p.avancer(Math.round(dureeMs / 2));
      repondre(p, b);
      jusqua(p, "revelation");
      const v = tele<"revelation">(p);
      expect([gainDe(v, a), gainDe(v, b), gainDe(v, c), gainDe(v, d)]).toEqual([100, 75, 0, 58]);
      expect(p.vue<Tel<"revelation">>(a)).toMatchObject({ gain: 100, points: 100, rang: 1 });
      expect(p.vue<Tel<"revelation">>(c)).toMatchObject({ gain: 0, points: 0, rang: 4 });
    },
    "feuille restée blanche : le dessinateur ne gagne rien, même si le mot est trouvé": (t) => {
      const p = t.partie(3);
      commencer(p, false);
      const d = dessinateur(p);
      for (const id of chercheurs(p)) repondre(p, id);
      expect(gainDe(tele<"revelation">(p), d)).toBe(0);
      expect(gainDe(tele<"revelation">(p), chercheurs(p)[0]!)).toBe(100);
    },
    "les gains s’ajoutent, tous les dessins valent autant, et l’écran final montre les totaux": (t) => {
      const p = t.partie(4, { humains: 0, graine: 3 });
      p.finir();
      const total = new Map(p.joueurs.map((id) => [id, 0]));
      const trouves = new Map(p.joueurs.map((id) => [id, 0]));
      for (const v of revelations(p)) {
        for (const g of v.gains) {
          total.set(g.joueurId, total.get(g.joueurId)! + g.gain);
          expect(g.gain).toBeLessThanOrEqual(100);
          if (g.joueurId === v.dessinateurId) continue;
          expect(g.gain === 0 || g.gain >= 50).toBe(true);
          if (g.gain > 0) trouves.set(g.joueurId, trouves.get(g.joueurId)! + 1);
        }
        for (const j of v.joueurs) expect(j.points).toBe(total.get(j.joueurId));
      }
      const { classement } = p.vue<Extract<VueTeleTrait, { etape: "resultats" }>>("tele");
      expect(classement).toEqual(p.classement.map((joueurId) => ({ joueurId, points: total.get(joueurId), trouves: trouves.get(joueurId) })));
      expect(classement.map((l) => l.points)).toEqual([...total.values()].sort((a, b) => b - a));
      for (const [i, l] of classement.entries()) expect(p.vue(l.joueurId)).toMatchObject({ etape: "resultats", rang: i + 1, points: l.points });
    },
  },

  departage: {
    "à égalité de points, le plus de mots trouvés passe devant": (t) => {
      const p = t.partie(3);
      // A trouve un mot aussitôt (100). B en trouve deux à la dernière seconde (50 + 50). Personne ne dessine.
      const [a, b] = ["j1", "j2"];
      let [deA, deB] = [0, 0];
      while (deA < 1 || deB < 2) {
        commencer(p, false);
        const { tour: numero } = tele<"dessin">(p);
        if (deA < 1 && dessinateur(p) !== a) deA += repondre(p, a) === null ? 1 : 0;
        if (deB < 2 && dessinateur(p) !== b) {
          p.avancer(Math.floor((tele<"dessin">(p).finA - p.maintenant) / 100) * 100 - 100);
          deB += repondre(p, b) === null ? 1 : 0;
        }
        p.jusqua(() => tour(p) !== numero || p.etat.sousPhase !== "jeu", "le dessin suivant");
      }
      p.finir();
      const { classement, issue } = p.vue<Extract<VueTeleTrait, { etape: "resultats" }>>("tele");
      expect(classement).toEqual([{ joueurId: b, points: 100, trouves: 2 }, { joueurId: a, points: 100, trouves: 1 }, { joueurId: "j3", points: 0, trouves: 0 }]);
      expect(issue).toEqual({ gagnant: true, departage: traitPourTrait.declaration.regleDepartage.fr });
    },
    "autant de points et autant de mots : les réponses les plus rapides passent devant": (t) => {
      const p = t.partie(3);
      commencer(p, false);
      const [a, b] = chercheurs(p) as [string, string];
      repondre(p, b);
      p.avancer(100);
      repondre(p, a);
      expect([gainDe(tele<"revelation">(p), a), gainDe(tele<"revelation">(p), b)]).toEqual([100, 100]);
      p.finir();
      expect(p.classement.slice(0, 2)).toEqual([b, a]);
    },
  },

  messages: {
    "mal formé, hors bornes ou avec un champ de trop : refusé, et rien ne change": (t) => {
      const p = t.partie(3);
      commencer(p);
      const [d, a] = [dessinateur(p), chercheurs(p)[0]!];
      const n = tour(p);
      const bon = portion(2);
      const refuses: [string, unknown][] = [
        [a, null], [a, "CHAT"], [a, {}], [a, { tour: n }], [a, { mot: "XYLO" }], [a, { tour: n, mot: "" }], [a, { tour: n, mot: 5 }], [a, { tour: n, mot: "xylo" }], [a, { tour: n, mot: "ÉTÉ" }],
        [a, { tour: n, mot: "  -  " }], [a, { tour: n, mot: "A".repeat(21) }], [a, { tour: n, mot: "XYLO", triche: 1 }], [a, { tour: n + 1, mot: "XYLO" }],
        [d, { tour: n, trait: null }], [d, { tour: n, trait: { ...bon, points: "AB" } }], [d, { tour: n, trait: { ...bon, points: "é*!" } }], [d, { tour: n, trait: { ...bon, points: "" } }],
        [d, { tour: n, trait: { ...bon, points: "A".repeat(603) } }], [d, { tour: n, trait: { ...bon, couleur: 9 } }], [d, { tour: n, trait: { ...bon, taille: -1 } }], [d, { tour: n, trait: { ...bon, id: 1.5 } }],
        [d, { tour: n, trait: { ...bon, id: -1 } }], [d, { tour: n, trait: { ...bon, depuis: TRAIT_POINTS_MAX } }], [d, { tour: n, trait: { ...bon, x: 1 } }], [d, { tour: n, annuler: true }], [d, { tour: n, effacer: "tout" }],
      ];
      p.avancer(1_000);
      const avant = JSON.stringify([p.vue("tele"), p.vue(d), p.vue(a)]);
      for (const [id, message] of refuses) {
        expect(p.envoyer(id, message), JSON.stringify(message)).toEqual(expect.any(String));
        p.avancer(200);
        expect(JSON.stringify([p.vue("tele"), p.vue(d), p.vue(a)])).toBe(avant);
      }
    },
    "chacun son rôle : le dessinateur ne répond pas, les autres ne choisissent ni ne dessinent, on ne trouve qu’une fois": (t) => {
      const p = t.partie(4);
      const [d, a] = [dessinateur(p), chercheurs(p)[0]!];
      expect(envoyer(p, a, { choix: 0 })).toBe("Ce n’est pas à toi de choisir le mot.");
      expect(envoyer(p, a, { mot: "XYLO" })).toBe("Attends le début du dessin.");
      commencer(p);
      p.avancer(500);
      expect(envoyer(p, a, { trait: portion(2) })).toBe("Ce n’est pas à toi de dessiner.");
      expect(envoyer(p, a, { effacer: 9 })).toBe("Ce n’est pas à toi de dessiner.");
      expect(tele<"dessin">(p).traits).toHaveLength(1);
      expect(repondre(p, d)).toBe("Tu dessines\u00a0: laisse les autres chercher.");
      expect(tele<"dessin">(p).joueurs.map((j) => j.trouve)).toEqual([null, null, null, null]);
      expect(repondre(p, a)).toBeNull();
      expect(repondre(p, a)).toBe("Tu as déjà trouvé le mot.");
    },
    "un message en retard, ou un deuxième choix, ne change rien et ne dérange personne": (t) => {
      const p = t.partie(3);
      commencer(p);
      const [d, n] = [dessinateur(p), tour(p)];
      const mot = p.vue<Tel<"dessine">>(d).mot;
      expect(envoyer(p, d, { choix: 2 })).toBeNull();
      expect(p.vue<Tel<"dessine">>(d).mot).toBe(mot);
      const [a, b] = chercheurs(p) as [string, string];
      const reponse = p.reponse<string>();
      repondre(p, a);
      repondre(p, b);
      const fin = JSON.stringify(p.vue("tele"));
      expect(envoyer(p, d, { trait: portion(5) })).toBeNull();
      expect(JSON.stringify(p.vue("tele"))).toBe(fin);
      p.avancer(5_100);
      const apres = JSON.stringify(p.vue("tele"));
      for (const m of [{ tour: n, mot: reponse }, { tour: n, choix: 0 }, { tour: n, trait: portion(6) }, { tour: n, annuler: 1 }]) expect(p.envoyer(a, m)).toBeNull();
      expect(JSON.stringify(p.vue("tele"))).toBe(apres);
    },
    "annuler et effacer portent sur un numéro : reçus deux fois, ils n’enlèvent rien de plus": (t) => {
      const p = t.partie(3);
      commencer(p);
      const d = dessinateur(p);
      const ids = (): number[] => (p.avancer(250), tele<"dessin">(p).traits.map((x) => x.id));
      for (const id of [2, 3, 4]) envoyer(p, d, { trait: portion(id) });
      expect(ids()).toEqual([1, 2, 3, 4]);
      envoyer(p, d, { annuler: 4 });
      envoyer(p, d, { annuler: 4 });
      expect(ids()).toEqual([1, 2, 3]);
      envoyer(p, d, { trait: portion(4) });
      envoyer(p, d, { trait: portion(6) });
      expect(ids()).toEqual([1, 2, 3, 6]);
      envoyer(p, d, { effacer: 3 });
      envoyer(p, d, { trait: portion(2) });
      envoyer(p, d, { effacer: 3 });
      expect(ids()).toEqual([6]);
    },
  },

  bots: {
    "un bot choisit un mot qu’il sait dessiner, et le trace à la vitesse d’un doigt": (t) => {
      for (let graine = 1; graine <= 6; graine++) {
        const p = t.partie(5, { humains: 0, graine });
        p.finir();
        expect(revelations(p)).toHaveLength(5);
        for (const v of revelations(p)) {
          expect(Object.keys(DESSINS)).toContain(v.mot);
          expect(v.traits.length).toBeGreaterThan(0);
          const envois = p.messages.filter((m) => (m.message as { tour: number }).tour === v.tour && "trait" in (m.message as object));
          // Le pilote coupe un bot au 51e message : avec le choix, tout le dessin doit passer.
          expect(envois.length).toBeLessThan(50);
          const choix = p.messages.find((m) => (m.message as { tour: number }).tour === v.tour && "choix" in (m.message as object))!;
          expect(envois[0]!.a - choix.a, "du mot choisi au premier trait").toBeGreaterThanOrEqual(1_000);
          expect(v.traits.length).toBeLessThanOrEqual(DESSINS[v.mot]!.length);
          for (const [i, m] of envois.entries()) if (i > 0) expect(m.a - envois[i - 1]!.a).toBeGreaterThanOrEqual(100);
          // Personne n’a trouvé avant la fin de son tracé : le dessin est complet, comme prévu.
          if (v.traits.length === DESSINS[v.mot]!.length) expect(envois.at(-1)!.a - envois[0]!.a).toBeLessThan(25_000);
        }
      }
    },
    "les bots essaient des mots de la bonne longueur, se trompent, trouvent plus souvent avec des lettres, et ne gagnent pas toujours le même": (t) => {
      const premiers = new Set<string>();
      const compte = { juste: 0, faux: 0, presque: 0 };
      const parLettres = [0, 0];
      for (let graine = 1; graine <= 12; graine++) {
        const p = t.partie(6, { humains: 0, graine });
        p.finir();
        premiers.add(p.classement[0]!);
        for (const v of p.vues) {
          const vue = v.vue as VueTelephoneTrait;
          if (v.cible === "tele" || vue.etape !== "devine" || !vue.dernier) continue;
          const vu = `${v.cible}/${vue.dernier.id}/${graine}`;
          if (vus.has(vu)) continue;
          vus.add(vu);
          compte[vue.dernier.verdict]++;
          if (vue.dernier.verdict === "juste") parLettres[lettresVisibles(vue.cases) > 0 ? 1 : 0]!++;
        }
      }
      expect(premiers.size).toBeGreaterThanOrEqual(4);
      expect(compte.juste).toBeGreaterThan(compte.faux);
      expect(compte.faux).toBeGreaterThan(30);
      expect(compte.presque).toBeGreaterThan(3);
      expect(parLettres[1]).toBeGreaterThan(parLettres[0]!);
      expect(parLettres[0]).toBeGreaterThan(20);
    },
  },

  absences: {
    "dessinateur parti : on l’attend 6 s, puis un autre dessine, et ce qui était trouvé ne compte pas": (t) => {
      const p = t.partie(4);
      commencer(p);
      const [d, n] = [dessinateur(p), tour(p)];
      expect(tele<"dessin">(p).titre).toBe("Dessin 1 sur 4");
      repondre(p, chercheurs(p)[0]!);
      p.deconnecter(d);
      p.avancer(5_900);
      expect(tour(p)).toBe(n);
      p.avancer(200);
      // Lui absent, il reste un dessin pour chacun des trois autres.
      expect(tele<"choix">(p)).toMatchObject({ mode: "choix", tour: n + 1, titre: "Dessin 1 sur 3" });
      expect(dessinateur(p)).not.toBe(d);
      expect(tele<"choix">(p).joueurs.map((j) => j.points)).toEqual([0, 0, 0, 0]);
      p.finir();
      expect(revelations(p).some((v) => v.dessinateurId === d)).toBe(false);
      expect(p.classement.at(-1)).toBe(d);
    },
    "le dernier qui cherchait part : on révèle tout de suite, sans pénaliser le dessinateur": (t) => {
      const p = t.partie(4);
      commencer(p);
      const [a, b, c] = chercheurs(p) as [string, string, string];
      repondre(p, a);
      repondre(p, b);
      expect(mode(p)).toBe("dessin");
      p.deconnecter(c);
      expect(mode(p)).toBe("revelation");
      expect(gainDe(tele<"revelation">(p), dessinateur(p))).toBe(100);
    },
    "tous partis : le jeu s’arrête tout de suite": (t) => {
      const p = t.partie(3);
      commencer(p);
      for (const id of p.joueurs) p.deconnecter(id);
      expect(p.etat.sousPhase).not.toBe("jeu");
    },
  },

  reconnexion: {
    "dessinateur revenu avant les 6 s : il retrouve son mot et ses traits, et continue": (t) => {
      const p = t.partie(3);
      commencer(p);
      const [d, n] = [dessinateur(p), tour(p)];
      const { mot } = p.vue<Tel<"dessine">>(d);
      envoyer(p, d, { trait: portion(2) });
      p.deconnecter(d);
      p.avancer(4_000);
      p.reconnecter(d);
      p.avancer(3_000);
      expect(tour(p)).toBe(n);
      expect(p.vue<Tel<"dessine">>(d)).toMatchObject({ etape: "dessine", mot, traits: [{ id: 1 }, { id: 2 }] });
      expect(envoyer(p, d, { trait: portion(3) })).toBeNull();
      p.avancer(250);
      expect(tele<"dessin">(p).traits).toHaveLength(3);
    },
    "revenu après avoir trouvé, il garde son rang ; revenu après son tour manqué, il dessine à la fin": (t) => {
      const p = t.partie(5);
      commencer(p);
      const [d, a] = [dessinateur(p), chercheurs(p)[0]!];
      repondre(p, a);
      p.deconnecter(a);
      p.avancer(500);
      p.reconnecter(a);
      expect(p.vue<Tel<"devine">>(a)).toMatchObject({ trouve: 1, gain: 100 });
      p.deconnecter(d);
      p.avancer(6_100);
      expect(dessinateur(p)).not.toBe(d);
      p.reconnecter(d);
      for (let i = 0; i < 5; i++) {
        commencer(p);
        for (const id of chercheurs(p)) repondre(p, id);
        p.avancer(5_100);
      }
      expect(p.etat.sousPhase).not.toBe("jeu");
      const liste = revelations(p).map((v) => v.dessinateurId);
      expect([...liste].sort()).toEqual([...p.joueurs].sort());
      expect(liste.at(-1)).toBe(d);
    },
  },

  bornes: {
    "à trois joueurs, chacun est à la télé, dessine et répond": (t) => verifierTable(t.partie(3), 3),
    "à dix joueurs, chacun est à la télé, dessine et répond": (t) => verifierTable(t.partie(10), 10),
  },

  temps: {
    "de trois à dix joueurs, une table qui prend tout son temps finit avant le garde-fou, avec 90 s par dessin jusqu’à sept": (t) => {
      for (let n = 3; n <= 10; n++) {
        const p = t.partie(n);
        while (p.etat.sousPhase === "jeu") {
          // Chacun choisit à la dernière seconde, et personne ne trouve.
          p.avancer(tele<"choix">(p).finA - p.maintenant - 100);
          commencer(p);
          jusqua(p, "revelation");
          p.jusqua(() => mode(p) === "choix" || p.etat.sousPhase !== "jeu", "le dessin suivant");
        }
        expect(revelations(p), `${n} joueurs`).toHaveLength(n);
        expect(p.maintenant, `${n} joueurs`).toBeLessThan(p.finJeuA);
        const durees = (m: "choix" | "dessin"): number[] => vuesTele(p).flatMap(({ vue }) => (vue.mode === m ? [(vue as Tele<"choix" | "dessin">).dureeMs] : []));
        if (n <= 5) expect([Math.min(...durees("choix")), Math.min(...durees("dessin"))], `${n} joueurs`).toEqual([60_000, 90_000]);
        expect(Math.min(...durees("choix")), `${n} joueurs`).toBeGreaterThanOrEqual(20_000);
        expect(Math.min(...durees("dessin")), `${n} joueurs`).toBeGreaterThanOrEqual(40_000);
      }
    },
    "à huit, une table normale garde 90 s pour chaque dessin": (t) => {
      const p = t.partie(8);
      while (p.etat.sousPhase === "jeu") {
        p.avancer(12_000);
        commencer(p);
        const ici = tour(p);
        p.avancer(60_000);
        for (const id of chercheurs(p)) repondre(p, id);
        p.jusqua(() => tour(p) !== ici || p.etat.sousPhase !== "jeu", "le dessin suivant");
      }
      const dessins = vuesTele(p).flatMap(({ vue }) => (vue.mode === "dessin" ? [vue.dureeMs] : []));
      expect(new Set(dessins)).toEqual(new Set([90_000]));
      expect(revelations(p)).toHaveLength(8);
    },
    "une phase raccourcie par le moteur : aucun chrono ne dépasse la fin imposée": (t) => {
      for (const options of [{}, { dureeJeuMs: 60_000 }, { dureeJeuMs: 5_000 }]) {
        const p = t.partie(4, options);
        while (p.etat.sousPhase === "jeu") {
          if (mode(p) === "choix") commencer(p);
          p.jusqua(() => mode(p) === "choix" || p.etat.sousPhase !== "jeu", "le dessin suivant");
          if (mode(p) === "choix") p.avancer(100);
        }
        for (const { vue } of vuesTele(p)) if ("finA" in vue) expect(vue.finA).toBeLessThanOrEqual(p.finJeuA);
      }
    },
  },

  secret: {
    "le mot n’arrive ni à la télé, ni sur un autre téléphone, ni dans un refus, avant la révélation": (t) => {
      let vues = 0;
      for (let graine = 1; graine <= 10; graine++) {
        const p = t.partie(6, { humains: 0, graine });
        const secrets = new Map<number, MotTrait>();
        p.jusqua(() => {
          if (mode(p) === "dessin") secrets.set(tour(p), motDe(p));
          return p.etat.sousPhase !== "jeu";
        }, "la fin");
        for (const v of p.vues) {
          const vue = v.vue as Tel<"choix" | "dessine" | "devine"> | Tele<"dessin">;
          if (v.sousPhase !== "jeu" || vue.etape === "dessine" || (vue as { mode?: string }).mode === "revelation" || (vue as { etape: string }).etape === "revelation") continue;
          if (vue.etape === "choix" && v.cible === vue.dessinateurId) continue;
          const secret = secrets.get(vue.tour);
          // Sa propre bonne réponse, sur son seul téléphone.
          if (!secret || (vue.etape === "devine" && vue.dernier?.verdict === "juste")) continue;
          vues++;
          for (const forme of secret.formes) expect(compacter(lisible({ ...vue, dernier: null, joueurs: null })), `${v.cible} : ${forme}`).not.toContain(forme);
        }
      }
      expect(vues).toBeGreaterThan(1_000);
      const p = t.partie(4);
      commencer(p);
      const reponse = p.reponse<string>();
      const [d, a] = [dessinateur(p), chercheurs(p)[0]!];
      for (const id of chercheurs(p)) expect(compacter(lisible(p.vue(id)))).not.toContain(reponse);
      const refus = [repondre(p, d), repondre(p, a, reponse) ?? repondre(p, a, reponse), envoyer(p, a, { choix: 0 }), envoyer(p, a, { trait: portion(3) })];
      for (const r of refus) expect(compacter(String(r))).not.toContain(reponse);
    },
    "les trois mots proposés, puis le mot choisi, ne partent que chez le dessinateur": (t) => {
      const p = t.partie(4);
      const mots = p.vue<Tel<"choix">>(dessinateur(p)).mots!.map(compacter);
      for (const cible of ["tele", ...chercheurs(p)]) for (const m of mots) expect(compacter(JSON.stringify(p.vue(cible)))).not.toContain(m);
      expect(p.reponse()).toBeUndefined();
      envoyer(p, dessinateur(p), { choix: 2 });
      expect(p.reponse()).toBe(mots[2]);
      for (const cible of ["tele", ...chercheurs(p)]) expect(compacter(lisible(p.vue(cible)))).not.toContain(mots[2]);
    },
    "la bonne réponse d’un joueur, un « presque » et un mot qui contient la réponse ne se voient nulle part ailleurs": (t) => {
      const p = t.partie(4);
      commencer(p);
      const reponse = p.reponse<string>();
      const [a, b, c] = chercheurs(p) as [string, string, string];
      const ailleurs = (): string => compacter([b, c, "tele"].map((id) => lisible(p.vue(id))).join());
      for (const essai of [`${reponse}Q`.slice(0, 20), `GROS ${reponse}`.slice(0, 20), reponse]) {
        repondre(p, a, essai);
        p.avancer(300);
        expect(ailleurs()).not.toContain(compacter(essai));
      }
      expect(p.vue<Tel<"devine">>(a).trouve).toBe(1);
    },
  },

  rendu: ecrits
    ? {
        "la télé dit qui dessine, et montre une case par lettre": async (t) => {
          const p = t.partie(4);
          commencer(p);
          p.avancer(300);
          const texte = await p.ecran("tele");
          expect(texte).toContain(`${p.etat.joueurs.find((j) => j.id === dessinateur(p))!.pseudo} dessine`);
          expect(texte).not.toMatch(/thème/i);
        },
        "le téléphone du dessinateur montre son mot, celui des autres un clavier": async (t) => {
          const p = t.partie(3);
          commencer(p);
          for (const id of p.joueurs) expect(await p.ecran(id), id).toMatch(/À toi\u00a0!/i);
          expect(compacter(await p.ecran(dessinateur(p)))).toContain(p.reponse<string>());
          const texte = (await p.ecran(chercheurs(p)[0]!)).replace(/\s/g, "");
          for (const touche of "AZERTYUIOPQSDFGHJKLMWXCVBN") expect(texte).toContain(touche);
        },
        "l’écran final montre les joueurs et leur score": async (t) => {
          const p = t.partie(3);
          commencer(p);
          repondre(p, chercheurs(p)[0]!);
          p.finir();
          const texte = await p.ecran("tele");
          for (const j of p.etat.joueurs) expect(texte).toContain(j.pseudo);
          expect(texte).toContain("100");
        },
      }
    : { sansEcranReact: "Écrans en cours d’écriture par l’équipe Web : ces essais s’activent dès que son dossier existe." },
});

const vus = new Set<string>();

function verifierTable(p: PartieEssai, n: number): void {
  const dessine = new Set<string>();
  expect(tele<"choix">(p).joueurs.map((j) => j.joueurId).sort()).toEqual([...p.joueurs].sort());
  expect(p.joueurs).toHaveLength(n);
  for (let i = 0; i < n; i++) {
    commencer(p);
    dessine.add(dessinateur(p));
    const autres = chercheurs(p);
    for (const id of autres) expect(repondre(p, id)).toBeNull();
    expect(tele<"revelation">(p).joueurs.map((j) => j.trouve).filter((r) => r !== null).sort()).toEqual(autres.map((_, k) => k + 1));
    p.avancer(5_100);
  }
  expect([...dessine].sort()).toEqual([...p.joueurs].sort());
  p.finir();
  expect(new Set(p.classement).size).toBe(n);
}

describe("« Trait pour trait » : la feuille", () => {
  const points = Array.from({ length: 60 }, (_, i) => (i * 7) % 512);
  const morceau = (de: number, a: number) => portion(1, points.slice(2 * de, 2 * a), de);

  it("dans l’ordre, en double, en désordre ou avec des morceaux qui se recouvrent : le même trait", () => {
    const attendu = encoderPoints(points);
    for (const suite of [
      [[0, 10], [10, 20], [20, 30]],
      [[0, 10], [0, 10], [10, 20], [10, 20], [20, 30], [0, 10]],
      [[20, 30], [0, 10], [10, 20]],
      [[0, 15], [5, 22], [18, 30]],
    ] as const) {
      const f = new Feuille();
      for (const [de, a] of suite) f.ajouter(morceau(de, a));
      expect(f.lire()).toEqual([{ id: 1, couleur: 0, taille: 1, points: attendu }]);
    }
  });

  it("un morceau en avance ne se voit pas tant que le trou n’est pas comblé, et un seul point suffit à faire un trait", () => {
    const f = new Feuille();
    expect(f.ajouter(morceau(5, 6))).toBe("rien");
    expect(f.lire()).toEqual([]);
    expect(f.ajouter(morceau(0, 1))).toBe("change");
    expect(decoderPoints(f.lire()[0]!.points)).toHaveLength(2);
  });

  it("reste bornée, et rend sa place quand on annule ou qu’on efface", () => {
    const f = new Feuille();
    let dernier: string = "";
    for (let id = 1; id <= TRAIT_TRAITS_MAX + 5; id++) dernier = f.ajouter(portion(id));
    expect(dernier).toBe("use");
    expect(f.lire()).toHaveLength(TRAIT_TRAITS_MAX);
    f.annuler(3);
    expect(f.ajouter(portion(500))).toBe("change");
    f.effacer(500);
    expect(f.lire()).toEqual([]);
    const long = Array.from({ length: 400 }, (_, i) => i);
    for (let i = 0; i < 40; i++) f.ajouter(portion(501, long, i * 200));
    expect(f.lire()[0]!.points.length / 3).toBe(TRAIT_POINTS_MAX);
  });
});

describe("« Trait pour trait » : le débit et la taille des vues", () => {
  it("la télé reçoit cinq vues par seconde au plus, le dessinateur une toutes les deux secondes, et la dernière portion arrive toujours", () => {
    const p = new PartieEssai(traitPourTrait, 3);
    commencer(p);
    const d = dessinateur(p);
    p.avancer(1_000);
    const debut = p.vues.length;
    for (let i = 1; i <= 80; i++) {
      p.avancer(110);
      expect(envoyer(p, d, { trait: portion(2, [i, i], i - 1) })).toBeNull();
    }
    p.avancer(200);
    expect(tele<"dessin">(p).traits[1]!.points).toHaveLength(80 * 3);
    const heures = p.vues.slice(debut).filter((v) => v.cible === "tele").map((v) => v.a);
    expect(heures.length).toBeGreaterThan(30);
    for (const [i, a] of heures.entries()) if (i > 0) expect(a - heures[i - 1]!).toBeGreaterThanOrEqual(200);
    p.avancer(4_000);
    const accuses = p.vues.slice(debut).filter((v) => v.cible === d);
    for (const [i, v] of accuses.entries()) if (i > 0) expect(v.a - accuses[i - 1]!.a).toBeGreaterThanOrEqual(2_000);
    expect((accuses.at(-1)!.vue as Tel<"dessine">).traits).toEqual(tele<"dessin">(p).traits);
    // Le crayon est posé depuis longtemps : plus rien ne part.
    const total = accuses.length;
    p.avancer(4_000);
    expect(p.vues.slice(debut).filter((v) => v.cible === d)).toHaveLength(total);
  });

  it("une portion perdue se voit chez le dessinateur en deux secondes, même si la feuille n’a plus bougé ; renvoyée, elle comble le trou", () => {
    const p = new PartieEssai(traitPourTrait, 3);
    commencer(p);
    const d = dessinateur(p);
    p.avancer(5_000);
    const recus = (): number => p.vue<Tel<"dessine">>(d).traits.find((t) => t.id === 2)!.points.length / 3;
    envoyer(p, d, { trait: portion(2, BOUT, 0) });
    p.avancer(1_900);
    // La portion de rang 4 se perd en route ; celle d’après arrive, et attend.
    p.avancer(1_900);
    envoyer(p, d, { trait: portion(2, BOUT, 8) });
    p.avancer(2_000);
    expect(recus()).toBe(4);
    envoyer(p, d, { trait: portion(2, BOUT, 4) });
    p.avancer(2_000);
    expect(recus()).toBe(12);
    // Et la toute dernière portion perdue : un dernier accusé part quand même après le geste.
    envoyer(p, d, { trait: portion(2, BOUT, 12) });
    const avant = p.vues.filter((v) => v.cible === d).length;
    p.avancer(2_100);
    expect(p.vues.filter((v) => v.cible === d).length).toBeGreaterThan(avant);
    expect(recus()).toBe(16);
  });

  it("crayon usé : la feuille la plus pleine possible tient dans une vue de 16 Ko, à huit joueurs, et le dit au dessinateur", () => {
    for (const parTrait of [1, 25, 200]) {
      const p = new PartieEssai(traitPourTrait, 8);
      commencer(p);
      const d = dessinateur(p);
      const plein = Array.from({ length: 2 * parTrait }, (_, i) => 500 - (i % 90));
      let refus: string | null = null;
      for (let i = 0; i < 260 && mode(p) === "dessin" && refus === null; i++) {
        p.avancer(100);
        refus = envoyer(p, d, { trait: portion(10_000_000 + i, plein) });
        if (i < 12) repondre(p, chercheurs(p)[i % 7]!, `W${"Z".repeat(18)}${"ABCDEFGHIJKL"[i]}`);
      }
      expect(refus).toBe("Crayon usé\u00a0: annule ou efface pour continuer.");
      p.avancer(300);
      const taille = Buffer.byteLength(JSON.stringify(p.vue("tele")), "utf8");
      expect(taille).toBeLessThanOrEqual(VUE_MAX_OCTETS);
      expect(tele<"dessin">(p).essais.length).toBe(5);
      p.finir();
    }
  });
});

describe("« Trait pour trait » : les souvenirs", () => {
  /** Joue une partie, et rend ce que le module a donné au moteur. */
  const souvenirsDe = (n: number, jouer: (p: PartieEssai) => void, options = {}): { p: PartieEssai; souvenirs: Souvenir[] } => {
    let souvenirs: Souvenir[] = [];
    const espion: ModuleMiniJeu = {
      ...traitPourTrait,
      creer(ctx) {
        const jeu = traitPourTrait.creer(ctx);
        return { ...jeu, terminer: () => { const r = jeu.terminer(); souvenirs = r.souvenirs ?? []; return r; } };
      },
    };
    const p = new PartieEssai(espion, n, options);
    jouer(p);
    return { p, souvenirs };
  };

  it("chaque dessin de la partie est gardé, avec son mot, son auteur et combien l’ont trouvé", () => {
    const { p, souvenirs } = souvenirsDe(4, (q) => q.finir(), { humains: 0, graine: 4 });
    expect(souvenirs).toHaveLength(4);
    for (const [i, v] of revelations(p).entries()) {
      const auteur = p.etat.joueurs.find((j) => j.id === v.dessinateurId)!;
      expect(souvenirs[i]).toMatchObject({ genre: "dessin", titre: v.mot, auteur: { pseudo: auteur.pseudo, couleur: auteur.couleur } });
      expect(lireSouvenirDessin(souvenirs[i]!)).toEqual({ mot: v.mot, traits: v.traits, trouves: v.joueurs.filter((j) => j.trouve !== null).length });
    }
  });

  it("une feuille blanche n’est pas gardée ; un dessin que personne n’a trouvé, si", () => {
    const { souvenirs } = souvenirsDe(3, (p) => {
      commencer(p, false);
      jusqua(p, "revelation");
      commencer(p);
      p.finir();
    });
    expect(souvenirs).toHaveLength(1);
    expect(lireSouvenirDessin(souvenirs[0]!)).toMatchObject({ trouves: 0, traits: [{ id: 1 }] });
  });

  it("la feuille la plus pleine tient dans 64 Ko, et des données abîmées ne donnent rien", () => {
    const { souvenirs } = souvenirsDe(3, (p) => {
      commencer(p);
      const plein = Array.from({ length: 400 }, (_, i) => 500 - (i % 90));
      for (let i = 2; i < 60; i++) {
        p.avancer(150);
        envoyer(p, dessinateur(p), { trait: portion(i, plein) });
      }
      p.finir();
    });
    expect(Buffer.byteLength(JSON.stringify(souvenirs[0]))).toBeLessThan(64 * 1024);
    expect(Buffer.byteLength(JSON.stringify(souvenirs[0]))).toBeGreaterThan(8 * 1024);
    const bon = souvenirs[0]!;
    for (const donnees of [null, "x", {}, { mot: "CHAT" }, { mot: "CHAT", traits: [null] }, { mot: "CHAT", traits: [{ id: 1, couleur: 0, taille: 1, points: "é" }] }, { mot: "CHAT", traits: [{ id: 1, couleur: 99, taille: 1, points: encoderPoints(BOUT) }] }])
      expect(lireSouvenirDessin({ ...bon, donnees }), JSON.stringify(donnees)).toBeNull();
    expect(lireSouvenirDessin({ ...bon, genre: "meme" })).toBeNull();
  });
});

describe("« Trait pour trait » : les mots", () => {
  it("de 3 à 14 lettres, sans doublon, une centaine par difficulté au moins", () => {
    expect(MOTS.length).toBeGreaterThanOrEqual(400);
    const formes = MOTS.flatMap((m) => m.formes);
    expect(formes.filter((f, i) => formes.indexOf(f) !== i)).toEqual([]);
    for (const m of MOTS) {
      expect(m.mot, m.mot).toMatch(/^[A-Z]+(?:[ ’-][A-Z]+)*$/);
      expect(m.formes[0]!.length, m.mot).toBeGreaterThanOrEqual(3);
      expect(m.formes[0]!.length, m.mot).toBeLessThanOrEqual(14);
    }
    for (const d of [0, 1, 2]) expect(MOTS.filter((m) => m.difficulte === d).length).toBeGreaterThan(100);
  });

  it("accepte accents, articles, pluriels et synonymes ; « presque » à une lettre près, dès quatre lettres", () => {
    const mot = (texte: string): MotTrait => MOTS.find((m) => m.mot === texte)!;
    const verdicts = (cible: string, essais: string[]): string[] => essais.map((e) => juger(e, mot(cible)).verdict);
    expect(verdicts("VELO", ["VELO", "BICYCLETTE", "UN VELO", "VELOS", "vélo"])).toEqual(Array(5).fill("juste"));
    expect(verdicts("CHEVAL", ["CHEVAUX", "LE CHEVAL"])).toEqual(["juste", "juste"]);
    expect(verdicts("ARC-EN-CIEL", ["ARC EN CIEL", "ARCENCIEL", "ARC-EN-CIEL"])).toEqual(["juste", "juste", "juste"]);
    expect(verdicts("CHEVAL", ["CHEVLA", "CHEVA", "CHEVALE", "CHAVAL", "BICHEVAL"])).toEqual(["presque", "presque", "presque", "presque", "faux"]);
    expect(verdicts("ILE", ["ILS", "IL"])).toEqual(["faux", "faux"]);
    // Aucun de ceux-là ne passe à la télé : ils contiennent la réponse, ou presque.
    for (const [cible, essai] of [["CHAT", "CHATON"], ["CHAT", "GROS CHAT"], ["CHEVAL", "CHEVLA"], ["VELO", "MA BICYCLETTE"]] as const) expect(juger(essai, mot(cible)).montrable, essai).toBe(false);
    expect(juger("LION", mot("CHAT"))).toEqual({ verdict: "faux", montrable: true });
  });
});

describe("« Trait pour trait » : les dessins des bots", () => {
  it("une trentaine au moins, chacun pour un mot de la liste, dans la feuille, faisable en un tour, jamais deux fois pareil", () => {
    expect(Object.keys(DESSINS).length).toBeGreaterThanOrEqual(30);
    for (const [mot, modele] of Object.entries(DESSINS)) {
      expect(MOTS.some((m) => m.mot === mot), mot).toBe(true);
      const alea = new Alea(7);
      const [un, deux] = [tracer(modele, alea), tracer(modele, alea)];
      expect(un).not.toEqual(deux);
      expect(un.length).toBeLessThanOrEqual(25);
      for (const t of un) {
        expect(Math.min(...t.points)).toBeGreaterThanOrEqual(0);
        expect(Math.max(...t.points)).toBeLessThan(512);
        expect(t.couleur).toBeLessThan(8);
      }
    }
  });

  it("un bot sans dessin pour ses mots trace un point d’interrogation", () => {
    const vue: VueTelephoneTrait = { etape: "dessine", tour: 1, titre: "", dessinateurId: "j1", essai: false, mot: "MOT INCONNU", traits: [], trouves: 0, sur: 3, finA: 60_000, dureeMs: 60_000 };
    const alea = new Alea(3);
    const outils = { suivant: () => alea.suivant(), entier: (a: number, b: number) => alea.entier(a, b), choisir: <T>(l: readonly T[]) => alea.choisir(l) };
    const joueur = { id: "j1", pseudo: "Bot", avatar: "", couleur: "", connecte: true };
    const etapes = [...traitPourTrait.bot.repondre({ vue, reponse: undefined, niveau: 0.5, joueur, joueurs: [joueur], alea: outils, maintenant: 0, finJeuA: 60_000 })];
    expect(new Set(etapes.map((e) => (e.message as { trait: { id: number } }).trait.id)).size).toBe(2);
  });
});

describe("« Trait pour trait » : une soirée entière", () => {
  afterEach(() => vi.restoreAllMocks());
  const contexte = (numeroTour: number, graineSoiree?: number) => {
    const alea = new Alea(numeroTour * 97 + 5);
    return { numeroTour, graineSoiree, alea: { suivant: () => alea.suivant(), entier: (a: number, b: number) => alea.entier(a, b), choisir: <T>(l: readonly T[]) => alea.choisir(l) } };
  };

  it("aucun mot proposé à un joueur ne revient en huit tours, et deux soirées ne se ressemblent pas", () => {
    const soiree = (graine: number): string[] =>
      Array.from({ length: 8 }, (_, i) => creerTirage(contexte(i + 1, graine), false)).flatMap((tirage) => Array.from({ length: 12 }, () => tirage.proposer(false).map((m) => m.mot)).flat());
    const mots = soiree(1);
    expect(mots).toHaveLength(8 * 12 * 3);
    expect(new Set(mots).size).toBe(mots.length);
    expect(soiree(2).slice(0, 36)).not.toEqual(mots.slice(0, 36));
  });

  it("sans graine de soirée, deux tours voisins n’ont aucun mot en commun", () => {
    const mots = (n: number): string[] => Array.from({ length: 12 }, ((t) => () => t.proposer(false).map((m) => m.mot))(creerTirage(contexte(n), false))).flat();
    expect(mots(1).filter((m) => mots(2).includes(m))).toEqual([]);
  });

  it("avec des bots : leurs mots ont un dessin, ceux des joueurs n’en ont pas, et un mot dessiné ne revient pas", () => {
    const tirage = creerTirage(contexte(1, 9), true);
    const faits: string[] = [];
    for (let i = 0; i < 20; i++) {
      const mots = tirage.proposer(true);
      expect(new Set(mots).size).toBe(3);
      for (const m of mots) expect(Object.keys(DESSINS)).toContain(m.mot);
      tirage.retirer(mots[i % 3]!);
      faits.push(mots[i % 3]!.mot);
      for (const m of tirage.proposer(false)) expect(Object.keys(DESSINS)).not.toContain(m.mot);
    }
    expect(new Set(faits).size).toBe(20);
  });

  it("le moteur dit qui est un bot, et donne la même graine de soirée à chaque tour", () => {
    const recus: ContexteMiniJeu[] = [];
    const creer = traitPourTrait.creer.bind(traitPourTrait);
    vi.spyOn(traitPourTrait, "creer").mockImplementation((ctx) => (recus.push(ctx), creer(ctx)));
    const { banc, fin } = bancMiniJeu(ID_TRAIT_POUR_TRAIT, 4, { humains: 2, botsActifs: true });
    try {
      avancerJusqua(banc, () => recus.length === 2);
    } finally {
      fin();
    }
    expect(recus).toHaveLength(2);
    for (const ctx of recus) expect(ctx.joueurs.map((j) => j.bot).sort()).toEqual([false, false, true, true]);
    expect(recus[0]!.graineSoiree).toEqual(expect.any(Number));
    expect(recus[1]!.graineSoiree).toBe(recus[0]!.graineSoiree);
    expect(recus[1]!.graine).not.toBe(recus[0]!.graine);
  });
});

describe("« Trait pour trait » : 200 parties de bots", () => {
  it("moins de deux minutes par dessin, jamais la fin imposée, et dessiner rapporte autant que deviner, en moins d’une minute de calcul", () => {
    const debut = performance.now();
    const durees: number[] = [];
    for (let n = 3; n <= 8; n++) {
      let [auDessin, dessins, aDeviner, chances] = [0, 0, 0, 0];
      for (let graine = 1; graine <= 34; graine++) {
        const p = new PartieEssai(traitPourTrait, n, { humains: 0, graine: graine * 101 });
        p.jusqua(() => p.etat.sousPhase !== "jeu", "la fin", () => p.pasJusquAuProchainMinuteur());
        expect(p.messages.filter((m) => m.refus !== null)).toEqual([]);
        durees.push(p.temps);
        expect(p.temps, `${n} joueurs, tirage ${graine}`).toBeLessThan(n * 110_000);
        expect(p.maintenant).toBeLessThan(p.finJeuA);
        for (const v of revelations(p))
          for (const g of v.gains) {
            if (g.joueurId === v.dessinateurId) [auDessin, dessins] = [auDessin + g.gain, dessins + 1];
            else [aDeviner, chances] = [aDeviner + g.gain, chances + 1];
          }
      }
      const rapport = auDessin / dessins / (aDeviner / chances);
      expect(rapport, `${n} joueurs : dessiner rapporte ${rapport.toFixed(2)} fois deviner`).toBeGreaterThan(0.9);
      expect(rapport, `${n} joueurs : dessiner rapporte ${rapport.toFixed(2)} fois deviner`).toBeLessThan(1.1);
    }
    expect(durees).toHaveLength(204);
    expect(performance.now() - debut).toBeLessThan(60_000);
  }, 90_000);
});
