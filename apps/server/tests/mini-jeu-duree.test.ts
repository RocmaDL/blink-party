// Règle des 5 minutes : la vérification refuse un module trop court, la mesure du banc voit un jeu qui se termine trop
// tôt, et l’aide `manches.ts` choisit la bonne dernière manche.
import { describe, expect, it, vi } from "vitest";
import type { ContexteMiniJeu, ModuleMiniJeu } from "../src/mini-jeux/contrat.js";
import { avancement, dureeJeuPour, estDerniereManche } from "../src/mini-jeux/manches.js";
import { S } from "../src/mini-jeux/schema.js";
import { DUREE_JEU_MAX_S, DUREE_JEU_MIN_S, DUREE_TOTALE_MAX_S, creerRegistre, dureeJeuMs, dureeMinimaleMs, finTropTot, verifierDeclaration } from "../src/mini-jeux/verification.js";
import type { EssaisMiniJeu } from "./conformite/essais.js";
import { BORNES, mesurerDuree } from "./conformite/mesures.js";
import { PartieEssai } from "./conformite/partie-essai.js";

const DUREES = { mancheMaxMs: 12_000, finaleMinMs: 4_000, finaleMaxMs: 12_000 };

/** Un jeu à manches : 8 s pour appuyer, 4 s de révélation. `assez` : quand s’arrêter. */
function jeu(assez: (ctx: ContexteMiniJeu, manche: number) => boolean, dureeJeuSecondes = dureeJeuPour(DUREES)): ModuleMiniJeu {
  return {
    declaration: {
      contrat: 1, absent: "dernier", id: "essai-duree", nom: { fr: "Essai de durée" },
      regleEnUnePhrase: { fr: "Appuie." }, rappelEnUnePhrase: { fr: "Appuie." }, regleDepartage: { fr: "Tirage au sort." },
      joueursMin: 3, joueursMax: 8, dureeJeuSecondes, dureeMaxSecondes: dureeJeuSecondes + 30,
      retourAutorise: true, besoins: [], contenuRenouvelable: true, etiquettes: [],
    },
    messages: S.objet({ oui: S.booleen() }),
    bot: { question: (vue: { manche: number | null }) => (vue.manche === null ? null : `manche-${vue.manche}`), repondre: () => [{ apresMs: 2000, message: { oui: true } }] },
    creer(ctx) {
      const scores = new Map(ctx.joueurs.map((j) => [j.id, 0]));
      const faits = new Set<string>();
      let manche = 0;
      let ouverte = false;
      let derniere = false;
      let minuteur: { annuler(): void } | null = null;
      const montrer = (): void => {
        ctx.tele.afficher({ manche });
        for (const j of ctx.joueurs) ctx.telephone(j.id).afficher({ manche: ouverte && !faits.has(j.id) ? manche : null });
      };
      const ouvrir = (): void => {
        manche++;
        derniere = assez(ctx, manche);
        faits.clear();
        ouverte = true;
        montrer();
        minuteur = ctx.horloge.apres(8000, fermer);
      };
      const fermer = (): void => {
        minuteur?.annuler();
        ouverte = false;
        montrer();
        ctx.horloge.apres(4000, () => (derniere ? ctx.signaler.jeuTermine() : ouvrir()));
      };
      return {
        demarrerIntro: montrer,
        demarrerJeu: ouvrir,
        recevoir(j) {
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
const ESSAIS = { parfait: () => ({ oui: true }) } as unknown as EssaisMiniJeu<never, never>;
const TROIS_MANCHES = (_: ContexteMiniJeu, manche: number): boolean => manche >= 3;
const ADAPTATIF = (ctx: ContexteMiniJeu): boolean => estDerniereManche(ctx, DUREES);

describe("la déclaration d’un mini-jeu", () => {
  const refus = (dureeJeuSecondes: number, dureeMaxSecondes: number): string[] => verifierDeclaration({ ...jeu(ADAPTATIF).declaration, dureeJeuSecondes, dureeMaxSecondes });

  it("est refusée sous 5 minutes de jeu, avec une phrase qui dit quoi faire", () => {
    const [phrase] = refus(299, 330);
    expect(phrase).toContain("299 s, c’est trop court");
    expect(phrase).toContain("au moins 5 minutes");
    expect(phrase).toContain("ctx.finAuPlusTotA()");
    expect(() => creerRegistre([jeu(ADAPTATIF, 60)])).toThrow(/Essai|essai-duree.*refusé/s);
  });

  it("est acceptée de 300 à 390 s de jeu, 420 s tout compris", () => {
    expect(DUREE_JEU_MIN_S).toBe(300);
    expect(DUREE_JEU_MAX_S).toBe(390);
    expect(refus(300, 330)).toEqual([]);
    expect(refus(390, 420)).toEqual([]);
    expect(refus(391, 420)).toEqual(expect.arrayContaining([expect.stringContaining("391 s, c’est trop long")]));
    expect(refus(300, 421)).toEqual([expect.stringContaining(`${DUREE_TOTALE_MAX_S} s au plus`)]);
    expect(refus(360, 389)).toEqual([expect.stringContaining("inférieur à intro + jeu + résultats (390 s)")]);
  });
});

describe("la durée donnée au jeu", () => {
  const decl = { ...jeu(ADAPTATIF).declaration, dureeJeuSecondes: 360, dureeMaxSecondes: 390 };

  it("est celle de la déclaration, et la fin au plus tôt tombe à 5 minutes", () => {
    expect(dureeJeuMs(decl, 15_000, 15_000)).toBe(360_000);
    expect(dureeMinimaleMs(decl, 360_000)).toBe(300_000);
  });

  it("raccourcie par un essai, elle avance la fin au plus tôt dans la même proportion", () => {
    expect(dureeMinimaleMs(decl, 36_000)).toBe(30_000);
  });

  it("une fin trop tôt se signale, sauf si tous sont partis ou si la phase est raccourcie", () => {
    const etat = { jeuMs: 360_000, finAuPlusTotA: 300_000, maintenant: 120_000, presents: 3 };
    expect(finTropTot(decl, etat)).toContain("180 s avant les 5 minutes");
    expect(finTropTot(decl, { ...etat, maintenant: 300_000 })).toBeNull();
    expect(finTropTot(decl, { ...etat, presents: 0 })).toBeNull();
    expect(finTropTot(decl, { ...etat, jeuMs: 60_000 })).toBeNull();
  });
});

describe("la mesure du critère « duree-minimale »", () => {
  it("voit un jeu qui déclare 5 minutes mais s’arrête après trois manches", () => {
    for (const d of mesurerDuree(jeu(TROIS_MANCHES, 324), ESSAIS, 2)) {
      expect(d.aussitotMs[0]).toBeLessThan(BORNES.dureeJeuMinMs);
      expect(d.muetsMs[0]).toBeLessThan(BORNES.dureeJeuMinMs);
    }
  });

  it("voit un jeu qui ne dure 5 minutes que si personne ne répond", () => {
    for (const d of mesurerDuree(jeu((_, manche) => manche >= 25, 324), ESSAIS, 2)) {
      expect(d.muetsMs[0]).toBeGreaterThanOrEqual(BORNES.dureeJeuMinMs);
      expect(d.aussitotMs[0]).toBeLessThan(BORNES.dureeJeuMinMs);
    }
  });

  it("accepte un jeu dont le nombre de manches s’adapte, à 3 comme à 8 joueurs", () => {
    const mesures = mesurerDuree(jeu(ADAPTATIF), ESSAIS, 2);
    expect(mesures.map((d) => d.n)).toEqual([3, 8]);
    for (const d of mesures) {
      expect(d.aussitotMs[0]).toBeGreaterThanOrEqual(BORNES.dureeJeuMinMs);
      expect(d.muetsMs[1]).toBeLessThanOrEqual(DUREE_JEU_MAX_S * 1000);
    }
  });

  it("le journal de l’hôte local dit de combien le jeu est trop court", () => {
    const p = new PartieEssai(jeu(TROIS_MANCHES, 324), 3);
    const journal = vi.fn();
    (p.hote as unknown as { ecouteur: { journal: typeof journal } }).ecouteur.journal = journal;
    p.finir();
    expect(journal).toHaveBeenCalledWith("avertissement", expect.stringContaining("s’est terminé 264 s avant les 5 minutes"));
  });
});

describe("la dernière manche", () => {
  const contexte = (ecoule: number, auPlusTot: number | null = 300_000, fin: number | null = 324_000) => ({ horloge: { maintenant: () => ecoule } as ContexteMiniJeu["horloge"], finJeuA: () => fin, finAuPlusTotA: () => auPlusTot });

  it("est la première qui atteint les 5 minutes, même jouée au plus vite", () => {
    expect(estDerniereManche(contexte(295_999), DUREES)).toBe(false);
    expect(estDerniereManche(contexte(296_000), DUREES)).toBe(true);
  });

  it("vient plus tôt quand la phase raccourcie ne laisse plus la place d’une manche et d’une finale", () => {
    expect(estDerniereManche(contexte(6_000, 25_000, 30_000), DUREES)).toBe(false);
    expect(estDerniereManche(contexte(6_001, 25_000, 30_000), DUREES)).toBe(true);
  });

  it("la durée à déclarer laisse toujours la finale tenir en entier", () => {
    expect(dureeJeuPour(DUREES)).toBe(320);
  });

  it("l’avancement va de 0 à 1 en 5 minutes, et reste à 1 ensuite", () => {
    expect(avancement(contexte(0), 0)).toBe(0);
    expect(avancement(contexte(150_000), 0)).toBe(0.5);
    expect(avancement(contexte(310_000), 0)).toBe(1);
    expect(avancement(contexte(0, null), 0)).toBe(1);
  });
});
