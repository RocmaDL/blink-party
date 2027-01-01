// Tests du mini-jeu « La roulette à tartes ».
// 1. Les essais rangés par famille (docs/mini-jeux/normes.md) ; le banc commun y ajoute conformité, bots, rythme, écrans.
// 2. Ce que le banc ne regarde pas : l’ordre du canon dans toutes les vues, l’équilibre, la durée, les phrases.
import { describe, expect, it } from "vitest";
import {
  ROULETTE_GADGETS_MAX,
  ROULETTE_PARIS_POUR_REVENIR,
  type GadgetRoulette,
  type JoueurRoulette,
  type MessageRoulette,
  type ProjectileRoulette,
  type VerdictRoulette,
  type VueTeleRoulette,
  type VueTelephoneRoulette,
} from "@blink/shared";
import { rouletteATartes } from "../src/mini-jeux/roulette-a-tartes.js";
import { audaceDe, botRoulette, partDeTartes, type ReponseRoulette } from "../src/mini-jeux/roulette-a-tartes-bot.js";
import { creerBonimenteur, ETAPES_ESSAI, PHRASE_MAX, PHRASES_ROULETTE, type InstantRoulette } from "../src/mini-jeux/roulette-a-tartes-phrases.js";
import { Alea } from "../src/moteur/alea.js";
import { jouerParfait } from "./conformite/mesures.js";
import { PartieEssai, verifierMiniJeu, type TableEssai } from "./conformite/verifier.js";

type Tele<E extends VueTeleRoulette["etape"]> = Extract<VueTeleRoulette, { etape: E }>;
type Tel<E extends VueTelephoneRoulette["etape"]> = Extract<VueTelephoneRoulette, { etape: E }>;

const tele = (p: PartieEssai) => p.vue<Tele<"jeu">>("tele");
const tel = (p: PartieEssai, id: string) => p.vue<Tel<"jeu">>(id);
const ligne = (p: PartieEssai, id: string): JoueurRoulette => tele(p).joueurs.find((x) => x.joueurId === id)!;
const prochain = (p: PartieEssai) => p.reponse<ReponseRoulette>().projectile;
const contraire = (x: ProjectileRoulette): ProjectileRoulette => (x === "tarte" ? "confettis" : "tarte");
const enJeu = (p: PartieEssai) => p.etat.sousPhase === "jeu";
const mode = (p: PartieEssai) => (enJeu(p) && tele(p).etape === "jeu" ? tele(p).mode : null);
const jusquaChoix = (p: PartieEssai) => p.jusqua(() => mode(p) === "choix", "un choix");
const jusquaMode = (p: PartieEssai, m: Tele<"jeu">["mode"]) => p.jusqua(() => mode(p) === m, `le mode ${m}`);
const autreQue = (p: PartieEssai, ...ids: string[]): string => tele(p).joueurs.find((x) => x.vies > 0 && !ids.includes(x.joueurId))!.joueurId;

const viser = (p: PartieEssai, cible: string, id = tele(p).actifId) => p.envoyer(id, { coup: tele(p).coup, cible });
const parier = (p: PartieEssai, id: string, pari: ProjectileRoulette) => p.envoyer(id, { coup: tel(p, id).coup, pari });
const sortir = (p: PartieEssai, id: string, gadget: GadgetRoulette, victime?: string) => p.envoyer(id, { coup: tele(p).coup, gadget, ...(victime ? { victime } : {}) });

/** Un tir entier : tous les autres parient (juste sauf `faux`), le joueur actif vise. Rend le verdict, et s’arrête dessus. */
function tir(p: PartieEssai, cible: string | null, { muets = [], faux = [] }: { muets?: string[]; faux?: string[] } = {}): VerdictRoulette {
  jusquaChoix(p);
  const { actifId } = tele(p);
  const vrai = prochain(p);
  for (const id of p.joueurs) if (id !== actifId && !muets.includes(id)) parier(p, id, faux.includes(id) ? contraire(vrai) : vrai);
  expect(viser(p, cible ?? actifId)).toBeNull();
  jusquaMode(p, "verdict");
  return tele(p).verdict!;
}
/** Avance de tir en tir, chacun se visant ou visant `cible`, jusqu’à ce que le prochain projectile soit celui-ci. */
function jusquaProjectile(p: PartieEssai, voulu: ProjectileRoulette): void {
  jusquaChoix(p);
  for (let i = 0; i < 40 && prochain(p) !== voulu; i++) {
    // Des confettis sur soi ne coûtent rien ; une tarte part sur qui a le plus de vies.
    const solide = [...tele(p).joueurs].sort((a, b) => b.vies - a.vies)[0]!.joueurId;
    tir(p, prochain(p) === "tarte" ? solide : tele(p).actifId, { muets: p.joueurs });
    p.jusqua(() => mode(p) !== "verdict", "la fin du verdict");
    jusquaChoix(p);
  }
  expect(prochain(p)).toBe(voulu);
}
/** Joue la première manche sans sortir personne, puis s’arrête au premier choix de la Dernière fournée. */
function jusquaFournee(p: PartieEssai): void {
  for (jusquaChoix(p); tele(p).manche.numero === 1; jusquaChoix(p)) {
    const solide = [...tele(p).joueurs].sort((a, b) => b.vies - a.vies)[0]!.joueurId;
    tir(p, prochain(p) === "tarte" ? solide : autreQue(p, tele(p).actifId), { muets: p.joueurs });
  }
}
/** Cherche une partie où le joueur actif a ce gadget dès le premier tour, et la rend au moment de choisir. */
function avecGadget(t: TableEssai, n: number, gadget: GadgetRoulette, condition: (p: PartieEssai) => boolean = () => true): PartieEssai {
  for (let graine = 1; graine < 200; graine++) {
    const p = t.partie(n, { graine });
    jusquaChoix(p);
    if (ligne(p, tele(p).actifId).gadgets.includes(gadget) && condition(p)) return p;
  }
  throw new Error(`aucune partie avec le gadget ${gadget}`);
}

/** Vues de la télé, une par instant. */
function instants(p: PartieEssai): (Tele<"jeu"> & { a: number })[] {
  const vues = new Map<number, Tele<"jeu"> & { a: number }>();
  for (const { cible, vue, a } of p.vues) if (cible === "tele" && (vue as VueTeleRoulette).etape === "jeu" && !vues.has((vue as Tele<"jeu">).coup)) vues.set((vue as Tele<"jeu">).coup, { ...(vue as Tele<"jeu">), a });
  return [...vues.values()];
}
const verdicts = (p: PartieEssai) => instants(p).flatMap((v) => (v.mode === "verdict" ? [v.verdict!] : []));
const titres = (p: PartieEssai) => [...new Set(instants(p).map((v) => v.manche.titre))];
const bots = (t: TableEssai, n: number, graine: number) => {
  const p = t.partie(n, { humains: 0, graine });
  p.finir();
  return p;
};

// Il voit à travers le canon : il se vise quand ce sont des confettis, sinon il vise qui mène. Il sort tous ses gadgets, sauf
// le goûteur : la table attend donc autant qu’elle peut attendre, et le critère `rythme` le voit.
const parfait = ({ vue, reponse, joueur }: { vue: VueTelephoneRoulette; reponse: ReponseRoulette | null; joueur: string }): MessageRoulette | null => {
  if (vue.etape !== "jeu" || !reponse) return null;
  const { coup, moi, joueurs, doubleCreme } = vue;
  // Les paris restent ouverts pendant qu’un gadget sert.
  if (!vue.aMoi) return vue.peutParier && vue.pari === null ? { coup, pari: reponse.projectile } : null;
  if (vue.mode !== "choix") return null;
  const rang = joueurs.findIndex((x) => x.joueurId === joueur);
  const autres = [...joueurs.slice(rang + 1), ...joueurs.slice(0, rang)].filter((x) => x.vies > 0);
  // Trop près de la fin de la partie : le jeu refuse les gadgets.
  const permis = vue.gadgetsPermis;
  if (permis) {
    if (moi.gadgets.includes("loupe") && vue.vu === null) return { coup, gadget: "loupe" };
    if (moi.gadgets.includes("serviette") && moi.vies < moi.viesMax) return { coup, gadget: "serviette" };
    if (moi.gadgets.includes("ficelle") && !autres[0]!.ficele) return { coup, gadget: "ficelle", victime: autres[0]!.joueurId };
  }
  if (reponse.projectile === "confettis") return { coup, cible: joueur };
  autres.sort((x, y) => y.points - x.points);
  const solide = autres.find((x) => x.vies >= 2);
  if (permis && moi.gadgets.includes("double_creme") && !doubleCreme && solide) return { coup, gadget: "double_creme" };
  return { coup, cible: (doubleCreme && solide ? solide : autres[0]!).joueurId };
};

verifierMiniJeu<VueTelephoneRoulette, ReponseRoulette>(rouletteATartes, {
  parfait,

  regle: {
    "une charge montrée, puis un tir : choix, canon qui tourne, verdict ; viser un autre passe la main": (t) => {
      const p = t.partie(4);
      const { charge, restants, joueurs } = tele(p);
      expect(charge!.tartes).toBeGreaterThanOrEqual(1);
      expect(charge!.confettis).toBeGreaterThanOrEqual(1);
      expect(charge!.tartes + charge!.confettis).toBe(restants);
      for (const x of joueurs) expect(x).toMatchObject({ vies: 2, viesMax: 2, points: 0 });
      jusquaChoix(p);
      expect(tele(p).charge).toBeNull();
      const { actifId } = tele(p);
      const cible = autreQue(p, actifId);
      const v = tir(p, cible);
      expect(v).toMatchObject({ tireurId: actifId, cibleId: cible, rejoue: false });
      expect(instants(p).map((x) => x.mode)).toEqual(["charge", "choix", "tir", "verdict"]);
      jusquaChoix(p);
      expect(tele(p).actifId).toBe(p.joueurs[(p.joueurs.indexOf(actifId) + 1) % 4]);
    },
    "des confettis sur soi : on rejoue, et ça rapporte de plus en plus ; la tarte sur soi passe la main": (t) => {
      // Une partie qui commence par deux confettis de suite.
      let p = t.partie(3);
      for (let graine = 2; !p.reponse<ReponseRoulette>().ordre.startsWith("ccT"); graine++) p = t.partie(3, { graine });
      jusquaChoix(p);
      const { actifId } = tele(p);
      expect(tel(p, actifId).gainSoi).toBe(100);
      expect(tir(p, null)).toMatchObject({ projectile: "confettis", rejoue: true, degats: 0 });
      jusquaChoix(p);
      expect(tele(p).actifId).toBe(actifId);
      expect(tel(p, actifId).gainSoi).toBe(200);
      expect(tir(p, null).rejoue).toBe(true);
      expect(ligne(p, actifId)).toMatchObject({ points: 300, vies: 2 });
      expect(tir(p, null)).toMatchObject({ projectile: "tarte", rejoue: false, degats: 1, elimine: false });
      expect(ligne(p, actifId)).toMatchObject({ points: 300, vies: 1, tartes: 1 });
      jusquaChoix(p);
      expect(tele(p).actifId).not.toBe(actifId);
    },
    "chaque nouvelle charge donne un gadget à chacun, trois au plus, jamais deux fois le même": (t) => {
      let charges = 0;
      for (const graine of [1, 2, 3, 4, 5, 6]) {
        const p = bots(t, 4, graine);
        for (const v of instants(p)) {
          for (const x of v.joueurs) {
            expect(x.gadgets.length).toBeLessThanOrEqual(ROULETTE_GADGETS_MAX);
            expect(new Set(x.gadgets).size).toBe(x.gadgets.length);
          }
          if (v.mode === "charge") charges++;
        }
        expect(instants(p)[0]!.joueurs.map((x) => x.gadgets.length)).toEqual([1, 1, 1, 1]);
      }
      expect(charges).toBeGreaterThan(12);
    },
    "personne ne vise à temps : le joueur actif se vise, sans rejouer ni gagner de points": (t) => {
      const p = t.partie(3);
      jusquaProjectile(p, "confettis");
      const { actifId, joueurs } = tele(p);
      jusquaMode(p, "verdict");
      expect(tele(p).verdict).toMatchObject({ tireurId: actifId, cibleId: actifId, projectile: "confettis", rejoue: false, gains: [] });
      expect(ligne(p, actifId).points).toBe(joueurs.find((x) => x.joueurId === actifId)!.points);
      jusquaChoix(p);
      expect(tele(p).actifId).not.toBe(actifId);
    },
    "un éliminé qui devine trois tirs de suite revient avec une vie, une seule fois": (t) => {
      const victime = "j2";
      let retours = 0;
      // La première manche est trop courte pour sortir et revenir : tout se passe à la Dernière fournée, quand le canon s’y prête.
      for (let graine = 1; graine <= 400 && retours < 3; graine++) {
        const p = t.partie(4, { graine });
        jusquaFournee(p);
        // Tout le monde vise j2 dès que c’est une tarte, puis un autre ; et se vise sinon. Rend faux si la partie est finie.
        const coup = (muets: string[] = []): boolean => {
          p.jusqua(() => !enJeu(p) || mode(p) === "choix", "le tir suivant");
          if (!enJeu(p)) return false;
          const autre = tele(p).actifId === victime || ligne(p, victime).vies === 0 ? autreQue(p, tele(p).actifId, victime) : victime;
          tir(p, prochain(p) === "tarte" ? autre : null, { muets });
          return true;
        };
        while (ligne(p, victime).vies > 0 && coup([victime]));
        if (ligne(p, victime).vies > 0) continue;
        expect(tele(p).verdict).toMatchObject({ elimine: true, cibleId: victime, revenantId: null });
        expect(ligne(p, victime)).toMatchObject({ vies: 0, serie: 0 });
        let justes = 0;
        while (justes < ROULETTE_PARIS_POUR_REVENIR && coup()) {
          justes++;
          if (justes < ROULETTE_PARIS_POUR_REVENIR) expect(ligne(p, victime)).toMatchObject({ vies: 0, serie: justes });
        }
        if (justes < ROULETTE_PARIS_POUR_REVENIR) continue;
        expect(tele(p).verdict!.revenantId).toBe(victime);
        expect(ligne(p, victime)).toMatchObject({ vies: 1, serie: null });
        // Éliminé de nouveau : plus de série, il ne reviendra pas.
        while (ligne(p, victime).vies > 0 && coup([victime]));
        if (ligne(p, victime).vies > 0) continue;
        expect(ligne(p, victime).serie).toBeNull();
        retours++;
      }
      expect(retours).toBe(3);
    },
    "la Dernière fournée : tout le monde revient, le canon est chargé en crème, et elle finit la partie": (t) => {
      for (const n of [3, 8]) {
        const p = bots(t, n, 11);
        expect(titres(p).at(-1)).toBe("Dernière fournée");
        const debut = instants(p).find((v) => v.manche.titre === "Dernière fournée")!;
        expect(debut.mode).toBe("charge");
        expect(debut.joueurs.map((x) => x.vies)).toEqual(Array(n).fill(1));
        // De la crème à ras bord : plus de la moitié de tartes, ou la moitié quand le canon est minuscule.
        expect(debut.charge!.tartes).toBeGreaterThanOrEqual(debut.charge!.confettis);
        const finale = p.vues.map((v) => v.vue as Tele<"manche">).filter((v) => v.etape === "manche" && v.derniere);
        expect(finale.length).toBeGreaterThan(0);
        expect(finale[0]!.manche).toEqual({ numero: 2, titre: "Dernière fournée" });
        expect(finale[0]!.joueurs.find((x) => x.joueurId === finale[0]!.gagnantId)!.vies).toBeGreaterThan(0);
      }
    },
    "la première manche fait un tour de table, annoncé à l’écran à petite table, et le plus de vies l’emporte": (t) => {
      for (const n of [3, 4, 5, 6]) {
        const p = t.partie(n, { graine: 4 });
        const passages: string[] = [];
        const annonces: string[] = [];
        // Personne ne perd rien : les confettis d’un voisin, jamais les siens ; une tarte va toujours à la même personne.
        while (p.vue<VueTeleRoulette>("tele").etape === "jeu") {
          if (mode(p) === "choix") {
            passages.push(tele(p).actifId);
            annonces.push(tele(p).manche.titre);
            tir(p, autreQue(p, tele(p).actifId), { muets: p.joueurs });
          }
          p.jusqua(() => p.vue<VueTeleRoulette>("tele").etape !== "jeu" || mode(p) === "choix", "la suite");
        }
        const v = p.vue<Tele<"manche">>("tele");
        expect(v).toMatchObject({ etape: "manche", manche: { numero: 1, titre: "Manche 1" }, derniere: false });
        // Jusqu’à cinq, le tour est entier : on ne saute que les éliminés. Au-delà, l’heure peut l’écourter, et l’écran ne promet rien.
        expect(new Set(passages).size).toBe(passages.length);
        const sortis = v.joueurs.filter((x) => x.vies === 0 && !passages.includes(x.joueurId)).length;
        expect(passages.length + sortis).toBeGreaterThanOrEqual(n <= 5 ? n : 3);
        expect(new Set(annonces)).toEqual(new Set([n <= 5 ? "Un tour de table" : "Manche 1"]));
        const max = Math.max(...v.joueurs.map((x) => x.vies));
        expect(v.joueurs.find((x) => x.joueurId === v.gagnantId)!.vies).toBe(max);
        const places = p.joueurs.map((id) => p.vue<Tel<"manche">>(id).place);
        expect([...places].sort()).toEqual(p.joueurs.map((_, i) => i + 1));
        expect(p.vue<Tel<"manche">>(v.gagnantId)).toMatchObject({ place: 1, points: v.joueurs.find((x) => x.joueurId === v.gagnantId)!.points });
      }
    },
    "la Dernière fournée se joue jusqu’au dernier en jeu": (t) => {
      const p = t.partie(4, { humains: 0, graine: 2 });
      p.jusqua(() => p.vue<Tele<"manche">>("tele").etape === "manche" && p.vue<Tele<"manche">>("tele").derniere, "la fin de la Dernière fournée");
      const v = p.vue<Tele<"manche">>("tele");
      expect(v.joueurs.filter((x) => x.vies > 0).map((x) => x.joueurId)).toEqual([v.gagnantId]);
    },
    "avec une seule vie, aucun gadget inutile : ni serviette, ni double crème": (t) => {
      const sortis = [1, 2, 3].flatMap((graine) => instants(bots(t, 5, graine)).filter((v) => v.manche.numero === 2).flatMap((v) => v.joueurs.flatMap((x) => x.gadgets)));
      expect(new Set(sortis)).toEqual(new Set(["loupe", "gouteur", "ficelle"]));
    },
    "à l’essai, un gadget sort dès le premier tir, puisque la télé l’explique": (t) => {
      const p = t.partie(3, { graine: 3, entrainement: true });
      p.jusqua(() => p.vue<Tele<"jeu">>("tele").mode === "choix", "le premier tir de l’essai");
      const actif = p.vue<Tele<"jeu">>("tele").actifId;
      expect(p.vue<{ gadgetsPermis: boolean }>(actif).gadgetsPermis).toBe(true);
    },
    "l’essai : un canon de quatre, une consigne par tir, puis la vraie partie": (t) => {
      const p = t.partie(4, { humains: 0, graine: 3, entrainement: true });
      p.finir();
      const vues = instants(p);
      expect(new Set(vues.map((v) => v.manche.titre))).toEqual(new Set(["Essai"]));
      expect(vues[0]!.charge).toEqual({ tartes: 2, confettis: 2 });
      expect(vues[0]!.phrase).toBe(ETAPES_ESSAI.charge);
      expect(vues.filter((v) => v.mode === "charge")).toHaveLength(1);
      const tirs = vues.filter((v) => v.mode === "verdict").length;
      expect(tirs).toBeGreaterThanOrEqual(3);
      expect(tirs).toBeLessThanOrEqual(4);
      expect(vues.find((v) => v.mode === "choix")!.phrase).toMatch(/ choisit une cible\. Les autres parient\.$/);
    },
  },

  score: {
    "un pari juste vaut 20, une tarte donnée 100, et l’écran final dit les mêmes nombres": (t) => {
      const p = t.partie(4);
      jusquaProjectile(p, "tarte");
      const { actifId, joueurs } = tele(p);
      const [cible, juste, faux] = p.joueurs.filter((id) => id !== actifId) as [string, string, string];
      const avant = Object.fromEntries(joueurs.map((x) => [x.joueurId, x.points]));
      const v = tir(p, cible, { faux: [faux], muets: [cible] });
      expect(v.gains).toEqual(expect.arrayContaining([{ joueurId: actifId, gain: 100 }, { joueurId: juste, gain: 20 }]));
      expect(v.gains).toHaveLength(2);
      expect(v.paris).toEqual(expect.arrayContaining([{ joueurId: juste, juste: true }, { joueurId: faux, juste: false }]));
      expect(tel(p, juste).gain).toBe(20);
      expect(tel(p, faux).gain).toBe(0);
      const apres = Object.fromEntries(tele(p).joueurs.map((x) => [x.joueurId, x.points]));
      expect(apres).toEqual({ ...avant, [actifId]: avant[actifId]! + 100, [juste]: avant[juste]! + 20 });
      const classement = p.couper();
      const fin = p.vue<Tele<"resultats">>("tele");
      expect(fin.classement.map((x) => x.joueurId)).toEqual(classement);
      for (const x of fin.classement) expect(x.points).toBe(apres[x.joueurId]);
      expect(fin.classement.map((x) => x.points)).toEqual([...fin.classement.map((x) => x.points)].sort((a, b) => b - a));
      expect(fin.classement.find((x) => x.joueurId === actifId)!.tartesDonnees).toBeGreaterThanOrEqual(1);
      expect(p.vue(classement[0]!)).toMatchObject({ rang: 1, points: apres[classement[0]!] });
    },
    "les paris justes de suite rapportent de plus en plus, un pari faux remet à zéro": (t) => {
      const p = t.partie(4);
      const gains: number[] = [];
      for (let i = 0; i < 6 && gains.length < 5; i++) {
        jusquaChoix(p);
        const parieur = tele(p).actifId === "j1" ? null : "j1";
        const rate = gains.length === 3;
        const v = tir(p, tele(p).actifId, { muets: p.joueurs.filter((id) => id !== "j1"), faux: rate ? ["j1"] : [] });
        if (parieur) gains.push(v.gains.find((x) => x.joueurId === "j1")?.gain ?? 0);
        p.jusqua(() => mode(p) !== "verdict", "la suite");
      }
      expect(gains).toEqual([20, 50, 80, 0, 20]);
    },
    "à chaque élimination, ceux qui restent et qui ont joué gagnent des points ; un joueur muet n’en a jamais": (t) => {
      const p = t.partie(4, { graine: 5 });
      let v: VerdictRoulette | null = null;
      // Personne ne parie juste : seules comptent la tarte et la survie.
      for (let i = 0; i < 40 && !v?.elimine; i++) {
        jusquaChoix(p);
        const { actifId } = tele(p);
        // j4 ne touche jamais son téléphone ; les autres visent j3 quand c’est une tarte.
        if (actifId === "j4") {
          jusquaMode(p, "verdict");
          v = tele(p).verdict;
        } else v = tir(p, prochain(p) === "tarte" ? (actifId === "j3" ? "j1" : "j3") : null, { muets: ["j4"], faux: ["j1", "j2", "j3"] });
      }
      const sorti = v!.cibleId;
      const survivants = p.joueurs.filter((id) => id !== sorti && id !== "j4");
      const tarte = (id: string) => (v!.tireurId === id && sorti !== id ? 100 * v!.degats : 0);
      for (const id of survivants) expect(v!.gains.find((x) => x.joueurId === id)?.gain, id).toBe(100 + tarte(id));
      expect(ligne(p, "j4").points).toBe(0);
      p.couper();
      expect(p.vue<Tele<"resultats">>("tele").classement.find((x) => x.joueurId === "j4")!.points).toBe(0);
    },
    "tout compte double à la Dernière fournée": (t) => {
      const p = t.partie(3);
      p.jusqua(() => mode(p) === "choix" && tele(p).manche.titre === "Dernière fournée", "la Dernière fournée");
      jusquaProjectile(p, "tarte");
      const { actifId } = tele(p);
      expect(tel(p, actifId).gainSoi).toBe(200);
      const cible = autreQue(p, actifId);
      const autre = p.joueurs.find((id) => id !== actifId && id !== cible)!;
      const v = tir(p, cible, { muets: [cible] });
      expect(v.gains).toContainEqual({ joueurId: autre, gain: 40 + (v.elimine && ligne(p, autre).vies > 0 ? 300 : 0) });
    },
  },

  departage: {
    "à égalité de points, le moins de tartes reçues passe devant, et l’écran le dit": (t) => {
      const p = t.partie(4);
      jusquaProjectile(p, "tarte");
      const { actifId } = tele(p);
      const [touche, autre] = p.joueurs.filter((id) => id !== actifId && ligne(p, id).points === 0) as [string, string];
      // Les deux parient juste : même score. Seul l’un des deux prend la tarte.
      const muets = p.joueurs.filter((id) => id !== touche && id !== autre);
      tir(p, touche, { muets });
      const c = p.couper();
      const [a, b] = [touche, autre].map((id) => p.vue<Tele<"resultats">>("tele").classement.find((x) => x.joueurId === id)!);
      expect(a!.points).toBe(b!.points);
      expect(a!.tartesRecues).toBeGreaterThan(b!.tartesRecues);
      expect(c.indexOf(autre)).toBeLessThan(c.indexOf(touche));
      expect(p.vue<Tele<"resultats">>("tele").issue).toEqual({ gagnant: true, departage: rouletteATartes.declaration.regleDepartage.fr });
    },
  },

  messages: {
    "viser quand ce n’est pas son tour, viser un inconnu, viser deux fois : refusé avec la raison": (t) => {
      const p = t.partie(4);
      jusquaChoix(p);
      const { actifId } = tele(p);
      const autre = autreQue(p, actifId);
      expect(viser(p, actifId, autre)).toBe("Ce n’est pas ton tour de viser.");
      expect(viser(p, "j9")).toBe("Cette personne n’est plus en jeu.");
      expect(viser(p, "__proto__")).toBe("Cette personne n’est plus en jeu.");
      expect(viser(p, autre)).toBeNull();
      expect(viser(p, actifId)).toBe("Ta cible est déjà choisie.");
      expect(p.envoyer(actifId, { coup: tele(p).coup, gadget: "loupe" })).toBe("Ta cible est déjà choisie.");
    },
    "un pari se change tant que le choix est ouvert, puis se ferme ; le joueur actif ne parie pas": (t) => {
      const p = t.partie(4);
      jusquaChoix(p);
      const { actifId } = tele(p);
      const [a, b] = p.joueurs.filter((id) => id !== actifId) as [string, string];
      expect(parier(p, actifId, "tarte")).toBe("C’est à toi de viser, pas de parier.");
      expect(parier(p, a, "tarte")).toBeNull();
      expect(tel(p, a)).toMatchObject({ pari: "tarte", peutParier: true });
      expect(parier(p, a, "confettis")).toBeNull();
      expect(tel(p, a).pari).toBe("confettis");
      expect(tele(p).parieurs).toEqual([a]);
      viser(p, a);
      jusquaMode(p, "tir");
      expect(parier(p, b, "tarte")).toBe("Les paris sont fermés.");
      expect(tel(p, b)).toMatchObject({ pari: null, peutParier: false });
    },
    "un message en retard d’un tir est refusé ; parti juste avant un gadget, il compte": (t) => {
      const p = avecGadget(t, 3, "loupe");
      const { actifId, coup } = tele(p);
      const [a, b] = p.joueurs.filter((id) => id !== actifId) as [string, string];
      expect(sortir(p, actifId, "loupe")).toBeNull();
      expect(p.envoyer(a, { coup, pari: "tarte" })).toBeNull();
      jusquaMode(p, "choix");
      expect(p.envoyer(b, { coup, pari: "tarte" })).toBeNull();
      expect(viser(p, a)).toBeNull();
      p.jusqua(() => mode(p) === "choix" && tele(p).coup > coup + 4, "le tir suivant");
      expect(p.envoyer(a, { coup, pari: "tarte" })).toBe("Trop tard, la partie a avancé.");
      expect(p.envoyer(a, { coup: tele(p).coup + 1, pari: "tarte" })).toBe("Trop tard, la partie a avancé.");
    },
    "un gadget qu’on n’a pas, ou qui ne servirait à rien, est refusé et gardé": (t) => {
      const p = avecGadget(t, 3, "serviette");
      const { actifId } = tele(p);
      expect(sortir(p, actifId, "serviette")).toBe("Toutes tes vies sont déjà là.");
      expect(ligne(p, actifId).gadgets).toEqual(["serviette"]);
      expect(sortir(p, actifId, "gouteur")).toBe("Tu n’as pas ce gadget.");
      const q = avecGadget(t, 3, "ficelle");
      for (const victime of [undefined, tele(q).actifId, "j9"]) expect(sortir(q, tele(q).actifId, "ficelle", victime)).toBe("Choisis qui ficeler, parmi les joueurs en jeu.");
      expect(tele(q).mode).toBe("choix");
    },
    "un message mal formé est refusé": (t) => {
      const p = t.partie(3);
      jusquaChoix(p);
      const { actifId, coup } = tele(p);
      for (const m of [null, "tarte", {}, { coup }, { coup, cible: 3 }, { coup, cible: "" }, { coup: "2", cible: "j1" }, { coup, pari: "quiche" }, { coup, gadget: "canon" }, { coup, pari: "tarte", cible: "j1" }, { coup: 1.5, pari: "tarte" }]) {
        expect(p.envoyer(actifId, m), JSON.stringify(m)).toBe("Message invalide.");
        p.avancer(200);
      }
    },
  },

  bots: {
    "les bots visent, parient et se servent des cinq gadgets": (t) => {
      const vus = new Set<string>();
      const cibles = { soi: 0, autre: 0 };
      for (let graine = 1; graine <= 24; graine++) {
        const p = bots(t, 5, graine);
        for (const { message, joueur } of p.messages) {
          const m = message as { gadget?: string; pari?: string; cible?: string };
          vus.add(m.gadget ?? m.pari ?? "cible");
          if (m.cible) cibles[m.cible === joueur ? "soi" : "autre"]++;
        }
      }
      expect([...vus].sort()).toEqual(["cible", "confettis", "double_creme", "ficelle", "gouteur", "loupe", "serviette", "tarte"]);
      const part = cibles.soi / (cibles.soi + cibles.autre);
      expect(part).toBeGreaterThan(0.12);
      expect(part).toBeLessThan(0.45);
    },
    "un bot met entre 1,5 et 6 secondes à se décider, et jamais toujours pareil": (t) => {
      const delais: number[] = [];
      for (const graine of [1, 2, 3]) {
        const p = bots(t, 5, graine);
        const depuis = new Map(instants(p).filter((v) => v.mode === "choix").map((v) => [v.coup, v]));
        for (const { message, a } of p.messages) {
          const v = depuis.get((message as { coup: number }).coup);
          if (v && v.dureeMs === 60_000) delais.push(a - v.a);
        }
      }
      expect(delais.length).toBeGreaterThan(100);
      expect(Math.min(...delais)).toBeGreaterThanOrEqual(1_500);
      expect(Math.max(...delais)).toBeLessThanOrEqual(6_000);
      expect(new Set(delais.map((d) => Math.round(d / 500))).size).toBeGreaterThan(6);
    },
  },

  absences: {
    "le joueur actif s’en va : son tour passe aussitôt ; absent au suivant, il sort de la manche": (t) => {
      const p = t.partie(4);
      jusquaChoix(p);
      const parti = tele(p).actifId;
      p.deconnecter(parti);
      expect(tele(p).mode).toBe("choix");
      expect(tele(p).actifId).not.toBe(parti);
      expect(ligne(p, parti).vies).toBe(2);
      const avant = instants(p).length;
      p.jusqua(() => ligne(p, parti).vies === 0 || !enJeu(p), "sa sortie");
      // Personne ne l’a éliminé d’une tarte : il a manqué deux tours.
      expect(instants(p).slice(avant).some((v) => v.verdict?.cibleId === parti)).toBe(false);
      expect(instants(p).filter((v) => v.actifId === parti)).toHaveLength(2);
    },
    "le joueur actif s’en va pendant son propre gadget : son tour passe dès la fin du gadget, sans l’attendre une minute": (t) => {
      const p = avecGadget(t, 4, "loupe");
      const parti = tele(p).actifId;
      expect(sortir(p, parti, "loupe")).toBeNull();
      expect(mode(p)).toBe("gadget");
      p.deconnecter(parti);
      const depuis = p.maintenant;
      p.jusqua(() => mode(p) === "choix", "le tour suivant");
      expect(p.maintenant - depuis).toBeLessThan(4_000);
      expect(tele(p).actifId).not.toBe(parti);
    },
    "le dernier parieur attendu s’en va : le canon tourne tout de suite": (t) => {
      const p = t.partie(4);
      jusquaChoix(p);
      const { actifId } = tele(p);
      const [a, b, c] = p.joueurs.filter((id) => id !== actifId) as [string, string, string];
      viser(p, a);
      parier(p, a, "tarte");
      parier(p, b, "tarte");
      expect(tele(p).mode).toBe("choix");
      p.deconnecter(c);
      expect(tele(p).mode).toBe("tir");
    },
    "la cible s’en va pendant que le canon tourne : elle prend la tarte quand même": (t) => {
      const p = t.partie(4);
      jusquaProjectile(p, "tarte");
      const cible = autreQue(p, tele(p).actifId);
      const { vies } = ligne(p, cible);
      viser(p, cible);
      jusquaMode(p, "tir");
      p.deconnecter(cible);
      jusquaMode(p, "verdict");
      expect(tele(p).verdict).toMatchObject({ cibleId: cible, degats: 1 });
      expect(ligne(p, cible).vies).toBe(vies - 1);
      p.jusqua(() => !enJeu(p), "la fin du jeu");
    },
  },

  reconnexion: {
    "revenu avant son deuxième tour manqué, on est toujours en jeu et on peut viser": (t) => {
      const p = t.partie(4);
      jusquaChoix(p);
      const parti = tele(p).actifId;
      p.deconnecter(parti);
      p.avancer(1_000);
      p.reconnecter(parti);
      expect(tel(p, parti)).toMatchObject({ etape: "jeu", aMoi: false, peutParier: true });
      expect(parier(p, parti, "tarte")).toBeNull();
      p.jusqua(() => mode(p) === "choix" && tele(p).actifId === parti, "son tour");
      expect(tel(p, parti).aMoi).toBe(true);
      expect(tel(p, parti).cibles.at(-1)).toBe(parti);
      expect(viser(p, autreQue(p, parti))).toBeNull();
    },
    "revenu après avoir parié, on retrouve son pari": (t) => {
      const p = t.partie(4);
      jusquaChoix(p);
      const id = autreQue(p, tele(p).actifId);
      parier(p, id, "confettis");
      p.deconnecter(id);
      p.avancer(500);
      p.reconnecter(id);
      expect(tel(p, id)).toMatchObject({ mode: "choix", pari: "confettis" });
    },
  },

  bornes: {
    "à 3 joueurs : deux vies, trois rangs": (t) => {
      const p = t.partie(3);
      expect(tele(p).joueurs.map((x) => [x.joueurId, x.vies])).toEqual([["j1", 2], ["j2", 2], ["j3", 2]]);
      expect(p.finir()).toHaveLength(3);
      expect(p.vue<Tele<"resultats">>("tele").classement).toHaveLength(3);
    },
    "à 10 joueurs : deux vies, et le tir attend le pari du dixième": (t) => {
      const p = t.partie(10);
      expect(tele(p).joueurs.map((x) => x.vies)).toEqual(Array(10).fill(2));
      jusquaChoix(p);
      const { actifId } = tele(p);
      const dernier = p.joueurs.filter((id) => id !== actifId).at(-1)!;
      viser(p, dernier);
      for (const id of p.joueurs) if (id !== actifId && id !== dernier) parier(p, id, "tarte");
      expect(tele(p).mode).toBe("choix");
      parier(p, dernier, "tarte");
      expect(tele(p).mode).toBe("tir");
      expect(tele(p).parieurs).toHaveLength(9);
      expect(p.couper()).toHaveLength(10);
    },
  },

  temps: {
    "personne ne touche son téléphone : la partie finit d’elle-même, sans un point, et ne couronne personne": (t) => {
      for (const n of [3, 8]) {
        const p = t.partie(n);
        const { finJeuA } = p;
        p.finir();
        expect(p.maintenant).toBeLessThan(finJeuA);
        // Chaque question est restée ouverte une minute entière, la dernière comprise.
        for (const v of instants(p)) if (v.mode === "choix") expect(v.dureeMs).toBe(60_000);
        expect(p.vue<Tele<"resultats">>("tele").issue).toEqual({ gagnant: false, departage: "Personne n’a marqué de point\u00a0: rangs tirés au sort." });
      }
    },
    "60 s pour viser, et autant après un gadget ; la cible choisie, il en reste 10 pour parier": (t) => {
      const p = avecGadget(t, 4, "loupe");
      const { actifId } = tele(p);
      expect(tele(p).finA - p.maintenant).toBe(60_000);
      sortir(p, actifId, "loupe");
      jusquaMode(p, "choix");
      expect(tele(p).finA - p.maintenant).toBe(60_000);
      p.avancer(20_000);
      const { coup } = tele(p);
      viser(p, actifId);
      expect(tele(p)).toMatchObject({ mode: "choix", coup, finA: p.maintenant + 10_000 });
      expect(tel(p, "j1").finA).toBe(tele(p).finA);
      p.avancer(10_000);
      expect(tele(p).mode).toBe("tir");
    },
    "qui laisse passer deux tirs sans parier n’est plus attendu, et l’est de nouveau dès qu’il parie": (t) => {
      const p = t.partie(4, { graine: 9 });
      const attendu: boolean[] = [];
      for (let i = 0; i < 8 && attendu.length < 5; i++) {
        jusquaChoix(p);
        const { actifId } = tele(p);
        const [muet, ...parieurs] = p.joueurs.filter((id) => id !== actifId && id !== "j4").concat("j4").reverse() as [string, ...string[]];
        if (actifId === "j4") {
          tir(p, autreQue(p, "j4"));
          continue;
        }
        for (const id of parieurs) parier(p, id, "tarte");
        viser(p, autreQue(p, actifId));
        attendu.push(mode(p) === "choix");
        // Au troisième tir, il parie juste après : trop tard pour celui-ci, mais au suivant il parie à temps.
        if (attendu.length === 4) expect(parier(p, muet, "tarte")).toBe("Les paris sont fermés.");
        jusquaMode(p, "verdict");
      }
      expect(attendu.slice(0, 2)).toEqual([true, true]);
      expect(attendu.slice(2)).not.toContain(true);
    },
    "trop près de la fin, plus de gadget, et le téléphone le sait": (t) => {
      // Personne ne touche son téléphone, puis quelqu’un sort un gadget au dernier moment : il redonnerait une minute pour viser.
      const fin = (graine: number): PartieEssai | null => {
        const p = t.partie(8, { graine });
        for (;;) {
          p.jusqua(() => !enJeu(p) || mode(p) === "choix", "le tir suivant");
          if (!enJeu(p)) return null;
          const { actifId } = tele(p);
          if (!tel(p, actifId).gadgetsPermis && ligne(p, actifId).gadgets.length > 0) return p;
          p.jusqua(() => mode(p) !== "choix", "la suite");
        }
      };
      let p: PartieEssai | null = null;
      for (let graine = 1; graine <= 60 && !p; graine++) p = fin(graine);
      if (!p) throw new Error("aucune partie n’arrive assez près de la fin");
      const { actifId } = tele(p);
      const gadget = ligne(p, actifId).gadgets[0]!;
      const refus = gadget === "ficelle" ? sortir(p, actifId, gadget, autreQue(p, actifId)) : sortir(p, actifId, gadget);
      expect(refus).toBe("Plus le temps, vise quelqu’un\u00a0!");
      expect(viser(p, actifId)).toBeNull();
    },
    "phase raccourcie par le moteur : la Dernière fournée a lieu, et la partie finit d’elle-même": (t) => {
      for (const dureeJeuMs of [60_000, 120_000]) {
        for (const graine of [1, 2, 3]) {
          const p = t.partie(4, { dureeJeuMs, humains: 0, graine });
          const { finJeuA } = p;
          p.finir();
          expect(p.maintenant).toBeLessThan(finJeuA);
          expect(titres(p)).toContain("Dernière fournée");
        }
      }
    },
  },

  secret: {
    "l’ordre du canon n’est dans aucune vue, du début à la fin": (t) => {
      const p = t.partie(3, { humains: 0, graine: 6 });
      p.finir();
      for (const { vue } of p.vues) expect(JSON.stringify(vue)).not.toMatch(/ordre|canon"|"reponse|"[Tc]{2,}"/);
    },
    "la loupe ne parle qu’à son propriétaire, et le pari de chacun reste sur son téléphone": (t) => {
      for (const voulu of ["tarte", "confettis"] as const) {
        const p = avecGadget(t, 4, "loupe", (x) => prochain(x) === voulu);
        const { actifId } = tele(p);
        expect(tel(p, actifId).vu).toBeNull();
        expect(sortir(p, actifId, "loupe")).toBeNull();
        expect(tel(p, actifId).vu).toBe(voulu);
        for (const cible of ["tele", ...p.joueurs.filter((id) => id !== actifId)]) expect(JSON.stringify(p.vue(cible)), cible).not.toMatch(/"(tarte|confettis)"/);
        expect(tele(p).gadget).toEqual({ type: "loupe", victimeId: null, montre: null });
        jusquaMode(p, "choix");
        expect(tel(p, actifId).vu).toBe(voulu);
        const [a, ...autres] = p.joueurs.filter((id) => id !== actifId) as [string, ...string[]];
        parier(p, a, "tarte");
        for (const cible of ["tele", ...autres]) expect(JSON.stringify(p.vue(cible)), cible).not.toMatch(/"(tarte|confettis)"/);
        expect(tele(p).parieurs).toEqual([a]);
      }
    },
  },

  rendu: {
    "téléphone du joueur actif : ses cibles, ce que rapporte le culot, ses gadgets": async (t) => {
      const p = avecGadget(t, 4, "loupe");
      const { actifId } = tele(p);
      const ecran = await p.ecran(actifId);
      expect(ecran).toContain("À toi");
      expect(ecran).toContain("Qui vises-tu");
      for (const x of p.etat.joueurs) if (x.id !== actifId) expect(ecran).toContain(x.pseudo);
      expect(ecran).toContain("+100 si confettis");
      expect(ecran).toContain("Loupe");
      sortir(p, actifId, "loupe");
      jusquaMode(p, "choix");
      expect(await p.ecran(actifId)).toContain("vu à la loupe");
      for (const id of p.joueurs) if (id !== actifId) expect(await p.ecran(id)).not.toContain("loupe");
    },
    "téléphone d’un parieur : la question, puis son gain au verdict": async (t) => {
      const p = t.partie(4);
      jusquaProjectile(p, "tarte");
      const { actifId } = tele(p);
      const cible = autreQue(p, actifId);
      const parieur = autreQue(p, actifId, cible);
      const avant = await p.ecran(parieur);
      expect(avant).toContain("Que va-t-il sortir");
      expect(avant).toContain("Un pari juste rapporte des points.");
      tir(p, cible, { muets: p.joueurs.filter((id) => id !== parieur) });
      expect(await p.ecran(parieur)).toMatch(/\+20\s*points/);
      expect(await p.ecran(cible)).toContain("Une vie en moins.");
      expect(await p.ecran(actifId)).toMatch(/\+100\s*points/);
    },
    "téléphone d’un éliminé : combien de paris justes le ramènent": async (t) => {
      const p = t.partie(3, { graine: 3 });
      jusquaFournee(p);
      for (let i = 0; i < 40 && ligne(p, "j2").vies > 0; i++) {
        jusquaChoix(p);
        const solide = [...tele(p).joueurs].sort((a, b) => b.vies - a.vies)[0]!.joueurId;
        tir(p, prochain(p) === "tarte" ? (tele(p).actifId === "j2" ? solide : "j2") : null, { muets: ["j2"] });
      }
      jusquaChoix(p);
      expect(tel(p, "j2").moi).toMatchObject({ vies: 0, serie: 0 });
      expect(await p.ecran("j2")).toContain("Que va-t-il sortir");
      expect(await p.ecran("j2")).toMatch(/3\s+paris justes|trois paris justes/i);
    },
    "télé de secours : ce que contient le canon, qui joue, puis qui reçoit la tarte": async (t) => {
      const p = t.partie(4);
      const { tartes, confettis } = tele(p).charge!;
      const charge = await p.ecran("tele");
      expect(charge).toContain(`${tartes}\u00a0tarte`);
      expect(charge).toContain(`${confettis} confettis`);
      for (const x of p.etat.joueurs) expect(charge).toContain(x.pseudo);
      jusquaProjectile(p, "tarte");
      const pseudo = (id: string) => p.etat.joueurs.find((x) => x.id === id)!.pseudo;
      const { actifId } = tele(p);
      expect(await p.ecran("tele")).toMatch(new RegExp(`${pseudo(actifId)}\\s+Choisit sa cible`));
      const cible = autreQue(p, actifId);
      tir(p, cible);
      expect(await p.ecran("tele")).toContain(`Splatch\u00a0! ${pseudo(cible)}`);
    },
    "écrans de fin : les points de chacun à la télé, son rang au téléphone": async (t) => {
      const p = t.partie(4, { humains: 0, graine: 2 });
      p.finir();
      const { classement } = p.vue<Tele<"resultats">>("tele");
      const ecran = (await p.ecran("tele")).replace(/\s/g, "");
      for (const x of classement) {
        expect(ecran).toContain(p.etat.joueurs.find((y) => y.id === x.joueurId)!.pseudo.replace(/\s/g, ""));
        expect(ecran).toContain(String(x.points));
      }
      const dernier = await p.ecran(classement[3]!.joueurId);
      expect(dernier).toContain("Ton rang");
      expect(dernier.replace(/\s/g, "")).toContain(`${classement[3]!.points}point`);
    },
  },
});

/** Une partie de bots, sans passer par la table d’essai. */
const jouer = (n: number, graine: number): PartieEssai => {
  const p = new PartieEssai(rouletteATartes, n, { humains: 0, graine });
  p.jusqua(() => p.etat.sousPhase !== "jeu", "la fin du jeu", () => p.pasJusquAuProchainMinuteur());
  return p;
};

describe("roulette à tartes : le secret du canon", () => {
  it("sur 40 parties, avant chaque verdict, aucune vue ne contient le projectile qui vient, sauf loupe et goûteur", () => {
    let regards = 0;
    for (let graine = 1; graine <= 40; graine++) {
      const p = new PartieEssai(rouletteATartes, 3 + (graine % 6), { humains: 0, graine });
      let lues = 0;
      p.jusqua(() => {
        for (; lues < p.vues.length; lues++) {
          const { cible, vue } = p.vues[lues]!;
          const v = vue as Tele<"jeu"> & Partial<Tel<"jeu">>;
          if (v.etape !== "jeu" || v.mode === "verdict") continue;
          // On retire ce que le joueur a le droit de savoir : sa loupe, son pari, ce que le goûteur montre à tous.
          const { vu, pari, gadget, ...reste } = v;
          if (cible === "tele") expect([vu, pari]).toEqual([undefined, undefined]);
          if (vu) {
            regards++;
            expect(v.actifId, "seul le joueur qui tient le canon a pu regarder").toBe(cible);
          }
          if (gadget?.montre) expect(gadget.type).toBe("gouteur");
          expect(JSON.stringify({ ...reste, phrase: "" })).not.toMatch(/"(tarte|confettis)"(?!:)/);
          expect(reste.verdict).toBeNull();
        }
        return p.etat.sousPhase !== "jeu";
      }, "la fin du jeu", () => p.pasJusquAuProchainMinuteur());
    }
    expect(regards).toBeGreaterThan(20);
  });

  it("la phrase du tir ne nomme pas la cible et ne dépend pas de ce qui va sortir", () => {
    for (const texte of PHRASES_ROULETTE.suspense) expect(texte).not.toContain("{c}");
    for (const texte of PHRASES_ROULETTE.menace) expect(texte).not.toContain("{c}");
    for (let graine = 1; graine <= 30; graine++) {
      const p = jouer(5, graine);
      for (const v of instants(p)) {
        if (v.mode !== "tir" || v.cibleId === v.actifId) continue;
        expect(v.phrase).not.toContain(p.etat.joueurs.find((x) => x.id === v.cibleId)!.pseudo);
      }
    }
  });
});

describe("roulette à tartes : gadgets", () => {
  const table: TableEssai = { partie: (n, options) => new PartieEssai(rouletteATartes, n, options) };

  /** Une partie à trois où la première tarte est prête, et où le joueur suivant tient ce gadget. */
  const avecSuivant = (gadget: GadgetRoulette): PartieEssai => {
    for (let graine = 1; graine < 400; graine++) {
      const p = new PartieEssai(rouletteATartes, 3, { graine });
      jusquaChoix(p);
      const suivant = p.joueurs[(p.joueurs.indexOf(tele(p).actifId) + 1) % 3]!;
      if (prochain(p) === "tarte" && ligne(p, suivant).gadgets.includes(gadget)) return p;
    }
    throw new Error(`aucune partie où le suivant a ${gadget}`);
  };

  it("la serviette rend une vie, sans dépasser le départ", () => {
    const entier = avecGadget(table, 3, "serviette");
    expect(sortir(entier, tele(entier).actifId, "serviette")).toBe("Toutes tes vies sont déjà là.");
    // Entarté avant son tour, on s’essuie quand la manivelle arrive.
    const p = avecSuivant("serviette");
    const premier = tele(p).actifId;
    const actifId = p.joueurs[(p.joueurs.indexOf(premier) + 1) % 3]!;
    tir(p, actifId);
    expect(ligne(p, actifId).vies).toBe(1);
    jusquaChoix(p);
    expect(tele(p).actifId).toBe(actifId);
    expect(sortir(p, actifId, "serviette")).toBeNull();
    expect(ligne(p, actifId).vies).toBe(2);
    expect(ligne(p, actifId).gadgets).not.toContain("serviette");
  });

  it("le goûteur montre et retire le projectile, et les paris repartent de zéro", () => {
    const p = avecGadget(table, 3, "gouteur");
    const { actifId, restants, coup } = tele(p);
    const parieur = autreQue(p, actifId);
    parier(p, parieur, "tarte");
    const vrai = prochain(p);
    expect(sortir(p, actifId, "gouteur")).toBeNull();
    expect(tele(p)).toMatchObject({ mode: "gadget", restants: restants - 1, parieurs: [], gadget: { type: "gouteur", montre: vrai } });
    expect(p.envoyer(parieur, { coup, pari: "tarte" })).toBe("Trop tard, la partie a avancé.");
    jusquaMode(p, "choix");
    expect(tele(p).actifId).toBe(actifId);
    expect(tel(p, parieur)).toMatchObject({ pari: null, peutParier: true });
  });

  it("le goûteur avale le dernier projectile : on recharge, et c’est toujours au même joueur", () => {
    let vu = false;
    for (let graine = 1; graine < 300 && !vu; graine++) {
      const liste = instants(jouer(3, graine));
      const i = liste.findIndex((v) => v.mode === "gadget" && v.gadget!.type === "gouteur" && v.restants === 0);
      if (i < 0 || liste[i + 1]?.manche.titre !== liste[i]!.manche.titre) continue;
      vu = true;
      expect(liste[i + 1]).toMatchObject({ mode: "charge", actifId: liste[i]!.actifId });
      expect(liste[i + 2]).toMatchObject({ mode: "choix", actifId: liste[i]!.actifId });
    }
    expect(vu).toBe(true);
  });

  it("la double crème coûte deux vies, une seule fois ; perdue sur des confettis", () => {
    for (const voulu of ["tarte", "confettis"] as const) {
      const p = avecGadget(table, 3, "double_creme", (x) => prochain(x) === voulu);
      const { actifId } = tele(p);
      const cible = autreQue(p, actifId);
      expect(sortir(p, actifId, "double_creme")).toBeNull();
      expect(tele(p).doubleCreme).toBe(true);
      jusquaMode(p, "choix");
      const v = tir(p, cible);
      expect(v.degats).toBe(voulu === "tarte" ? 2 : 0);
      expect(ligne(p, cible).vies).toBe(voulu === "tarte" ? 0 : 2);
      expect(tele(p).doubleCreme).toBe(false);
      // 100 par vie, et sa part de l’élimination.
      if (voulu === "tarte") expect(v.gains).toContainEqual({ joueurId: actifId, gain: 350 });
    }
  });

  it("la ficelle fait passer un tour, un seul, et la télé le dit", () => {
    const p = avecGadget(table, 4, "ficelle");
    const { actifId } = tele(p);
    const victime = p.joueurs[(p.joueurs.indexOf(actifId) + 1) % 4]!;
    expect(sortir(p, actifId, "ficelle", victime)).toBeNull();
    expect(ligne(p, victime).ficele).toBe(true);
    jusquaMode(p, "choix");
    tir(p, victime);
    jusquaChoix(p);
    expect(tele(p).actifId).toBe(p.joueurs[(p.joueurs.indexOf(victime) + 1) % 4]);
    expect(ligne(p, victime).ficele).toBe(false);
    expect(tele(p).phrase).not.toBe("");
    p.jusqua(() => mode(p) === "choix" && tele(p).actifId === victime, "son tour suivant");
  });
});

describe("roulette à tartes : départs en série", () => {
  it("tout le monde part : le jeu s’arrête, sans attendre", () => {
    const p = new PartieEssai(rouletteATartes, 4);
    jusquaChoix(p);
    const debut = p.maintenant;
    for (const id of p.joueurs) p.deconnecter(id);
    expect(p.maintenant).toBe(debut);
    expect(p.etat.sousPhase).not.toBe("jeu");
  });

  it("il ne reste qu’un joueur connecté : les absents sortent, les manches s’enchaînent, la partie finit à l’heure", () => {
    for (const graine of [1, 2, 3, 4]) {
      const p = new PartieEssai(rouletteATartes, 4, { graine });
      const { finJeuA } = p;
      jusquaChoix(p);
      for (const id of ["j2", "j3", "j4"]) p.deconnecter(id);
      p.jusqua(() => !enJeu(p), "la fin du jeu");
      expect(p.maintenant).toBeLessThanOrEqual(finJeuA);
      expect(instants(p).length).toBeLessThan(400);
    }
  });

  it("un retour au moment de la dernière élimination : la manche continue avec le revenant", () => {
    // Sur beaucoup de parties, un verdict élimine l’avant-dernier et ramène quelqu’un : le tour suivant doit exister.
    let vus = 0;
    for (let graine = 1; graine <= 300 && vus < 2; graine++) {
      const liste = instants(jouer(4, graine));
      liste.forEach((v, i) => {
        if (!v.verdict?.elimine || !v.verdict.revenantId || v.joueurs.filter((x) => x.vies > 0).length !== 2) return;
        vus++;
        expect(["choix", "charge"]).toContain(liste[i + 1]?.mode);
        expect(v.joueurs.find((x) => x.joueurId === v.verdict!.revenantId)!.vies).toBe(1);
      });
    }
    expect(vus).toBeGreaterThan(0);
  });
});

describe("roulette à tartes : durée et équilibre", () => {
  // Le banc le mesure sur cinq parties à 3 joueurs. Ici, toutes les tailles, et assez de parties pour voir deux gadgets de suite.
  it("même quand tous les gadgets sortent, personne n’attend plus de 15 s entre deux gestes", { timeout: 60_000 }, () => {
    let pire = 0;
    let rafales = 0;
    for (let i = 0; i < 90; i++) {
      const p = new PartieEssai(rouletteATartes, 3 + (i % 6), { graine: (i + 1) * 104_729 });
      const debut = p.maintenant;
      const gestes = jouerParfait(p, { parfait } as never, p.joueurs);
      for (const id of p.joueurs) {
        const instantsDe = [debut, ...gestes.filter((g) => g.joueur === id).map((g) => g.a), p.maintenant];
        for (let k = 1; k < instantsDe.length; k++) pire = Math.max(pire, instantsDe[k]! - instantsDe[k - 1]!);
      }
      const liste = instants(p);
      rafales += liste.filter((v, k) => v.mode === "gadget" && liste[k + 2]?.mode === "gadget").length;
      for (const v of liste) expect(v.dureeMs, v.mode).toBeGreaterThanOrEqual({ charge: 3_300, choix: 3_000, gadget: 1_500, tir: 2_500, verdict: 2_900 }[v.mode]);
    }
    expect(rafales, "fois où deux gadgets se suivent").toBeGreaterThan(0);
    expect(pire).toBeLessThanOrEqual(15_000);
  });

  it("200 parties de bots, de 3 à 10 joueurs : 2 min 30 environ à quatre, 7 au plus à dix", { timeout: 60_000 }, () => {
    const parTable = new Map<number, { premierEnHaut: number; premiers: number; debutant: number }>();
    const durees = new Map<number, number[]>();
    let surSoi = 0;
    let tirs = 0;
    for (let i = 0; i < 208; i++) {
      const n = 3 + (i % 8);
      const p = jouer(n, (i + 1) * 7919);
      expect(p.temps, `${n} joueurs, partie ${i}`).toBeGreaterThanOrEqual(60_000);
      expect(p.temps, `${n} joueurs, partie ${i}`).toBeLessThanOrEqual(n <= 8 ? 360_000 : 420_000);
      durees.set(n, [...(durees.get(n) ?? []), p.temps]);
      const s = parTable.get(n) ?? { premierEnHaut: 0, premiers: 0, debutant: 0 };
      const premier = verdicts(p).find((v) => v.elimine)?.cibleId;
      if (premier) {
        s.premiers++;
        if (p.classement.indexOf(premier) < n / 2) s.premierEnHaut++;
      }
      if (p.classement[0] === instants(p)[0]!.actifId) s.debutant += n;
      parTable.set(n, s);
      for (const v of verdicts(p)) {
        tirs++;
        if (v.tireurId === v.cibleId) surSoi++;
      }
    }
    const moyenne = (n: number) => durees.get(n)!.reduce((a, b) => a + b, 0) / durees.get(n)!.length;
    expect(moyenne(3)).toBeGreaterThan(90_000);
    expect(moyenne(4)).toBeGreaterThan(120_000);
    expect(moyenne(4)).toBeLessThan(180_000);
    expect(moyenne(8)).toBeLessThan(300_000);
    const total = [...parTable.values()].reduce((a, s) => ({ premierEnHaut: a.premierEnHaut + s.premierEnHaut, premiers: a.premiers + s.premiers, debutant: a.debutant + s.debutant }));
    // Éliminé le premier, on finit encore souvent dans la première moitié.
    expect(total.premierEnHaut / total.premiers).toBeGreaterThan(0.25);
    // Commencer n’avantage pas : proche d’une part juste, mesurée toutes tables confondues.
    expect(total.debutant / 204).toBeGreaterThan(0.6);
    expect(total.debutant / 204).toBeLessThan(1.4);
    // Se viser soi-même est une vraie tentation, pas un réflexe.
    expect(surSoi / tirs).toBeGreaterThan(0.12);
    expect(surSoi / tirs).toBeLessThan(0.4);
  });
});

describe("roulette à tartes : bots", () => {
  const alea = (graine: number) => new Alea(graine);

  it("un bon bot compte presque juste, un mauvais se trompe plus souvent, et sans rien savoir il hésite", () => {
    const erreur = (niveau: number) => {
      const a = alea(3);
      let somme = 0;
      for (let i = 0; i < 2_000; i++) somme += Math.abs(partDeTartes({ tartes: 2, confettis: 6 }, niveau, a) - 0.25);
      return somme / 2_000;
    };
    expect(erreur(1)).toBeLessThan(0.03);
    expect(erreur(0)).toBeGreaterThan(erreur(1) * 3);
    expect(partDeTartes(undefined, 1, alea(1))).toBe(0.5);
  });

  it("le prochain projectile ne change rien à ce qu’il décide : il ne triche pas", () => {
    const p = new PartieEssai(rouletteATartes, 5, { graine: 2 });
    jusquaChoix(p);
    const reponse = p.reponse<ReponseRoulette>();
    const joueurs = p.etat.joueurs.map((x) => ({ id: x.id, pseudo: x.pseudo, avatar: "anneau", couleur: "tomate", connecte: true }));
    for (const id of p.joueurs) {
      for (let graine = 1; graine <= 60; graine++) {
        const decision = (r: ReponseRoulette) => [...botRoulette.repondre({ vue: tel(p, id), reponse: r, niveau: graine / 60, joueur: joueurs[0]!, joueurs, alea: alea(graine), maintenant: p.maintenant, finJeuA: p.finJeuA })];
        expect(decision({ ...reponse, projectile: "tarte", ordre: "TTcc" })).toEqual(decision({ ...reponse, projectile: "confettis", ordre: "ccTT" }));
      }
    }
  });

  it("une question de pari par projectile : la même quand un gadget sert, une autre au projectile suivant", () => {
    for (let graine = 1; graine <= 30; graine++) {
      const p = jouer(3 + (graine % 6), graine);
      for (const id of p.joueurs) {
        const vues = p.vues.filter((v) => v.cible === id).map((v) => v.vue as VueTelephoneRoulette);
        const vuesParProjectile: Set<string>[] = [new Set()];
        for (const v of vues) {
          if (v.etape !== "jeu") continue;
          // Un tir ou le goûteur consomme un projectile : la question d’après est une autre.
          if (v.mode === "verdict" || v.gadget?.type === "gouteur") vuesParProjectile.push(new Set());
          const question = botRoulette.question(v);
          if (question?.startsWith("parier")) vuesParProjectile.at(-1)!.add(question);
        }
        const posees = vuesParProjectile.filter((x) => x.size > 0);
        for (const x of posees) expect([...x]).toHaveLength(1);
        expect(new Set(posees.flatMap((x) => [...x])).size).toBe(posees.length);
      }
    }
  });

  it("les caractères vont du prudent à la tête brûlée", () => {
    const audaces = Array.from({ length: 200 }, (_, i) => audaceDe(alea(i).suivant()));
    for (const a of audaces) expect(a >= 0 && a < 1).toBe(true);
    expect(audaces.filter((a) => a < 0.25).length).toBeGreaterThan(20);
    expect(audaces.filter((a) => a > 0.75).length).toBeGreaterThan(20);
  });
});

describe("roulette à tartes : phrases", () => {
  const toutes = [...Object.entries(PHRASES_ROULETTE).flatMap(([instant, liste]) => liste.map((texte) => ({ instant: instant as InstantRoulette, texte }))), ...[ETAPES_ESSAI.charge, ...ETAPES_ESSAI.tirs].map((texte) => ({ instant: null, texte }))];

  it("au moins quarante phrases, toutes différentes, de soixante caractères au plus avec les plus longs pseudos", () => {
    expect(toutes.length).toBeGreaterThanOrEqual(40);
    expect(new Set(toutes.map((x) => x.texte)).size).toBe(toutes.length);
    for (const { texte } of toutes) {
      const dite = texte.replaceAll("{a}", "Maximilienne").replaceAll("{c}", "Barthélémy12");
      expect([...dite].length, dite).toBeLessThanOrEqual(PHRASE_MAX);
    }
  });

  it("typographie française, et aucun accord ni élision avec un pseudo", () => {
    for (const { texte } of toutes) {
      expect(texte, texte).not.toMatch(/'| [?!:;»]|« |\s$|\.\.\./);
      expect(texte, texte).not.toMatch(/\b(de|que|se|ne|le|la|jusque) \{[ac]\}/);
      // Dit à voix haute, « Plus de vies pour… » veut aussi dire « davantage de vies ».
      expect(texte, texte).not.toMatch(/^Plus de /);
      expect(texte, texte).not.toMatch(/\{[ac]\} (est|était|sera|a été) (?!quelque)\p{L}+(é|ée|ie|ue|is|ise|ert|erte)(?!\p{L})/u);
    }
  });

  it("jamais deux fois la même dans une partie, et la télé se tait quand la réserve est vide", () => {
    for (let graine = 1; graine <= 20; graine++) {
      const dites = instants(jouer(3 + (graine % 6), graine)).map((v) => v.phrase).filter(Boolean);
      expect(dites.length).toBeGreaterThan(20);
      expect(new Set(dites).size, `partie ${graine}`).toBe(dites.length);
    }
    const dire = creerBonimenteur((l) => [...l]);
    for (const texte of [...PHRASES_ROULETTE.passeFicelle].reverse()) expect(dire("passeFicelle", "", "Tom")).toBe(texte.replaceAll("{c}", "Tom"));
    expect(dire("passeFicelle", "", "Tom")).toBe("");
  });

  it("un pseudo piégé reste tel quel", () => {
    const dire = creerBonimenteur((l) => [...l]);
    expect(dire("retour", "x", "$&{a}")).toContain("$&{a}");
  });
});
