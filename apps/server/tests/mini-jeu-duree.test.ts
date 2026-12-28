// Longueur d’un mini-jeu (Rocma, 28/12/2026) : peu de manches, chacune prend son temps, 60 s au moins par action, et une
// seule manche à l’entraînement. La vérification refuse une déclaration hors bornes, l’aide `manches.ts` compte, et les
// mesures du banc voient les jeux qui ne tiennent pas ces règles.
import { describe, expect, it, vi } from "vitest";
import type { ContexteMiniJeu, DeclarationMiniJeu, ModuleMiniJeu } from "../src/mini-jeux/contrat.js";
import { ACTION_MIN_MS, avancementManche, derniereManche, dureeJeuManches } from "../src/mini-jeux/manches.js";
import { S } from "../src/mini-jeux/schema.js";
import { DUREE_JEU_MAX_S, DUREE_JEU_MIN_S, DUREE_TOTALE_MAX_S, ENTRAINEMENT_MAX_MS, MANCHES_MAX, creerRegistre, dureeJeuMs, verifierDeclaration } from "../src/mini-jeux/verification.js";
import type { EssaisMiniJeu } from "./conformite/essais.js";
import { BORNES, mesurerDuree, mesurerEntrainement, mesurerTempsDeJouer } from "./conformite/mesures.js";
import { ErreurPartie, PartieEssai } from "./conformite/partie-essai.js";
import { problemesChrono } from "./conformite/verifier.js";

const REVELATION_MS = 4000;

interface Reglages {
  /** Temps pour appuyer. */
  actionMs?: number;
  /** Quand s’arrêter. Par défaut, après la dernière manche. */
  fini?(ctx: ContexteMiniJeu, manche: number): boolean;
  declaration?: Partial<DeclarationMiniJeu>;
  demarrer?(ctx: ContexteMiniJeu): void;
}

/** Un jeu à manches : un appui par joueur, puis 4 s de révélation. */
function jeu({ actionMs = ACTION_MIN_MS, fini = derniereManche, declaration = {}, demarrer }: Reglages = {}): ModuleMiniJeu {
  const manches = declaration.manches ?? 3;
  const dureeJeuSecondes = declaration.dureeJeuSecondes ?? dureeJeuManches(manches, ACTION_MIN_MS + REVELATION_MS);
  return {
    declaration: {
      contrat: 1, absent: "dernier", id: "essai-duree", nom: { fr: "Essai de durée" },
      regleEnUnePhrase: { fr: "Appuie." }, rappelEnUnePhrase: { fr: "Appuie." }, regleDepartage: { fr: "Tirage au sort." },
      joueursMin: 3, joueursMax: 8, manches, dureeJeuSecondes, dureeMaxSecondes: dureeJeuSecondes + 30,
      retourAutorise: true, besoins: [], contenuRenouvelable: true, etiquettes: [], ...declaration,
    },
    messages: S.objet({ oui: S.booleen() }),
    bot: { question: (vue: { manche: number | null }) => (vue.manche === null ? null : `manche-${vue.manche}`), repondre: () => [{ apresMs: 2000, message: { oui: true } }] },
    creer(ctx) {
      const scores = new Map(ctx.joueurs.map((j) => [j.id, 0]));
      const faits = new Set<string>();
      let manche = 0;
      let ouverte = false;
      let minuteur: { annuler(): void } | null = null;
      const montrer = (): void => {
        ctx.tele.afficher({ manche });
        for (const j of ctx.joueurs) ctx.telephone(j.id).afficher({ manche: ouverte && !faits.has(j.id) ? manche : null });
      };
      const ouvrir = (): void => {
        manche++;
        faits.clear();
        ouverte = true;
        montrer();
        minuteur = ctx.horloge.apres(actionMs, fermer);
      };
      const fermer = (): void => {
        minuteur?.annuler();
        ouverte = false;
        montrer();
        ctx.horloge.apres(REVELATION_MS, () => (fini(ctx, manche) ? ctx.signaler.jeuTermine() : ouvrir()));
      };
      return {
        demarrerIntro: montrer,
        demarrerJeu() {
          demarrer?.(ctx);
          ouvrir();
        },
        recevoir(j) {
          if (!ouverte || faits.has(j)) return "Trop tard.";
          faits.add(j);
          scores.set(j, (scores.get(j) ?? 0) + 1);
          montrer();
          if ([...ctx.presents()].every((id) => faits.has(id))) fermer();
          return undefined;
        },
        joueurDeconnecte: () => undefined,
        joueurReconnecte: () => undefined,
        terminer: () => ({ classement: ctx.classer(scores) }),
        demarrerResultats: montrer,
        detruire: () => undefined,
      };
    },
  } as ModuleMiniJeu;
}
const ESSAIS = { parfait: ({ vue }: { vue: { manche: number | null } }) => (vue.manche === null ? null : { oui: true }) } as unknown as EssaisMiniJeu<never, never>;

describe("la déclaration d’un mini-jeu", () => {
  const refus = (d: Partial<DeclarationMiniJeu>): string[] => verifierDeclaration({ ...jeu().declaration, ...d });

  it("accepte de 30 à 900 s de jeu, 930 s tout compris", () => {
    expect([DUREE_JEU_MIN_S, DUREE_JEU_MAX_S, DUREE_TOTALE_MAX_S]).toEqual([30, 900, 930]);
    expect(refus({ dureeJeuSecondes: 30, dureeMaxSecondes: 60 })).toEqual([]);
    expect(refus({ dureeJeuSecondes: 900, dureeMaxSecondes: 930 })).toEqual([]);
    expect(refus({ dureeJeuSecondes: 29, dureeMaxSecondes: 60 })).toEqual([expect.stringContaining("29 s, c’est trop court")]);
    expect(refus({ dureeJeuSecondes: 901, dureeMaxSecondes: 930 })).toEqual(expect.arrayContaining([expect.stringContaining("901 s, c’est trop long")]));
    expect(refus({ dureeJeuSecondes: 360, dureeMaxSecondes: 389 })).toEqual([expect.stringContaining("inférieur à intro + jeu + résultats (390 s)")]);
  });

  it("dit son nombre de manches, de 1 à 12, ou rien pour une seule", () => {
    expect(refus({ manches: undefined })).toEqual([]);
    expect(refus({ manches: MANCHES_MAX })).toEqual([]);
    for (const manches of [0, MANCHES_MAX + 1, 2.5]) expect(refus({ manches })).toEqual([expect.stringContaining("manches : entier de 1 à 12")]);
    expect(() => creerRegistre([jeu({ declaration: { manches: 0 } })])).toThrow(/essai-duree.*refusé/s);
  });

  it("la phase jeu a la durée déclarée, dans le plafond commun", () => {
    expect(dureeJeuMs({ ...jeu().declaration, dureeJeuSecondes: 360, dureeMaxSecondes: 390 }, 15_000, 15_000)).toBe(360_000);
    expect(dureeJeuMs({ ...jeu().declaration, dureeJeuSecondes: 360, dureeMaxSecondes: 390 }, 23_000, 15_000)).toBe(352_000);
  });
});

describe("manches.ts", () => {
  it("la dernière manche est celle que dit ctx.manches", () => {
    expect([1, 2, 3, 4].map((n) => derniereManche({ manches: 3 }, n))).toEqual([false, false, true, true]);
    expect(derniereManche({ manches: 1 }, 1)).toBe(true);
  });

  it("l’avancement va de 0 à 1 ; il reste à 0 pour l’unique manche de l’entraînement", () => {
    expect([1, 2, 3].map((n) => avancementManche({ manches: 3 }, n))).toEqual([0, 0.5, 1]);
    expect(avancementManche({ manches: 1 }, 1)).toBe(0);
  });

  it("la durée à déclarer couvre toutes les manches au plus long, et 10 s de marge", () => {
    expect(dureeJeuManches(6, 65_000)).toBe(400);
  });
});

describe("les mesures du banc", () => {
  it("« manches » : le jeu finit seul avant le garde-fou, qui coupe un jeu sans fin", () => {
    const bon = mesurerDuree(jeu(), ESSAIS, 2);
    expect(bon.map((d) => d.n)).toEqual([3, 8]);
    const garde = jeu().declaration.dureeJeuSecondes * 1000;
    for (const d of bon) {
      expect(d.muetsMs).toEqual([3 * 64_000, 3 * 64_000]);
      expect(d.aussitotMs[1]).toBeLessThan(d.muetsMs[0]);
      expect(d.muetsMs[1]).toBeLessThan(garde);
    }
    for (const d of mesurerDuree(jeu({ fini: () => false }), ESSAIS, 1)) expect(d.muetsMs[1]).toBeGreaterThanOrEqual(garde);
  });

  it("« temps-de-jouer » : voit une question fermée avant 60 s, même une seule fois", () => {
    expect(BORNES.actionMs).toBe(60_000);
    expect(mesurerTempsDeJouer(jeu(), 1).ms).toBe(60_000);
    const court = mesurerTempsDeJouer(jeu({ actionMs: 20_000 }), 1);
    expect(court.ms).toBe(20_000);
    expect(court.ou).toContain("manche-");
    // Le garde-fou coupe la dernière manche : le joueur n’a pas eu ses 60 s.
    expect(mesurerTempsDeJouer(jeu({ declaration: { dureeJeuSecondes: 150 } }), 1).ms).toBeLessThan(60_000);
  });

  it("« entrainement » : une manche, qui finit seule en moins de 90 s, quelle que soit la table", () => {
    const mesures = mesurerEntrainement(jeu(), ESSAIS, 1);
    expect(mesures.map((e) => e.table)).toEqual([3, 8].flatMap((n) => ["muets", "qui répondent aussitôt", "bots", "muets, dont un qui part et revient"].map((q) => `${n} joueurs ${q}`)));
    for (const e of mesures) expect(e.ms, e.table).toBeLessThanOrEqual(64_000);
  });

  it("« entrainement » : voit un jeu qui ne s’arrête pas, et un jeu qui plante", () => {
    const sansFin = mesurerEntrainement(jeu({ fini: () => false }), ESSAIS, 1);
    expect(Math.max(...sansFin.map((e) => e.ms))).toBeGreaterThanOrEqual(ENTRAINEMENT_MAX_MS);
    const casse = jeu({
      demarrer: (ctx) => {
        if (ctx.entrainement) throw new Error("boum");
      },
    });
    expect(() => mesurerEntrainement(casse, ESSAIS, 1)).toThrow(ErreurPartie);
    expect(() => mesurerDuree(casse, ESSAIS, 1)).not.toThrow();
  });

  it("« un-seul-chrono » : un minuteur discret compte même caché, deux minuteurs sont refusés", () => {
    const cache = '<div class="bp-minuteur bp-minuteur--cache" aria-hidden="true"></div>';
    const visible = '<div class="bp-minuteur" role="progressbar"></div>';
    expect(problemesChrono([{ etape: "saisie", html: cache }], null)).toEqual([]);
    expect(problemesChrono([{ etape: "saisie", html: visible }], null)).toEqual([]);
    expect(problemesChrono([{ etape: "saisie", html: cache + visible }], null)).toEqual(["saisie : 2 chronos à l’écran"]);
    expect(problemesChrono([{ etape: "saisie", html: "<p>Rien</p>" }], null)).toHaveLength(1);
    expect(problemesChrono([{ etape: "saisie", html: cache }], "L’heure de fin est secrète.")).toHaveLength(1);
  });

  it("l’hôte local donne le contexte de l’entraînement, et le coupe à 90 s", () => {
    const demarrer = vi.fn((ctx: ContexteMiniJeu) => void expect([ctx.entrainement, ctx.manches, ctx.finJeuA()! - ctx.horloge.maintenant()]).toEqual([true, 1, 90_000]));
    const p = new PartieEssai(jeu({ demarrer, fini: () => false }), 3, { entrainement: true });
    p.finir();
    expect(demarrer).toHaveBeenCalledTimes(1);
    expect(p.temps).toBe(90_000);
    const vrai = vi.fn((ctx: ContexteMiniJeu) => void expect([ctx.entrainement, ctx.manches]).toEqual([false, 3]));
    new PartieEssai(jeu({ demarrer: vrai }), 3).finir();
    expect(vrai).toHaveBeenCalledTimes(1);
  });
});
