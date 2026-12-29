// Première fois qu’un mini-jeu sort : son film, un entraînement qui ne compte pas, puis le vrai jeu avec une instance
// neuve. Ensuite : un rappel de 7 s et le jeu. Le mini-jeu d’essai prend l’identifiant d’un jeu du catalogue de films.
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { PRESENTATIONS, type EtatPublic, type Souvenir } from "@blink/shared";
import type { ContexteMiniJeu, DeclarationMiniJeu, InstanceMiniJeu, ModuleMiniJeu } from "../src/mini-jeux/contrat.js";
import { REGISTRE_MINI_JEUX } from "../src/mini-jeux/index.js";
import { S } from "../src/mini-jeux/schema.js";
import { ENTRAINEMENT_MAX_MS } from "../src/mini-jeux/verification.js";
import { HorlogeSimulee } from "../src/moteur/horloge.js";
import { Partie } from "../src/moteur/partie.js";
import { clePresentation } from "../src/moteur/presentation-moteur.js";
import type { SouvenirsPartie } from "../src/moteur/souvenirs-moteur.js";
import { mettreEnPause, reprendre } from "../src/moteur/secours.js";
import type { EtatMoteur } from "../src/moteur/types.js";
import { avancerJusqua, type Banc } from "./aides.js";
import { avancerJusquaSousPhase, bancMiniJeu } from "./aides-mini-jeu.js";

const ID = "compte-juste";
const FILM = clePresentation(ID);
const registre = REGISTRE_MINI_JEUX as Map<string, ModuleMiniJeu>;
const vraiModule = registre.get(ID)!;

interface Trace {
  /** Contextes des instances, dans l’ordre de création. */
  ctx: ContexteMiniJeu[];
  recus: { instance: number; joueur: string; message: unknown }[];
  detruites: number[];
}

interface Options {
  declaration?: Partial<DeclarationMiniJeu>;
  demarrerJeu?(ctx: ContexteMiniJeu, instance: number): void;
  detruire?(ctx: ContexteMiniJeu): void;
  recevoir?(ctx: ContexteMiniJeu): void;
}

/** Tout le monde répond, puis le jeu s’arrête. Chaque instance rend un souvenir à son nom. */
function poserFactice(options: Options = {}): Trace {
  const trace: Trace = { ctx: [], recus: [], detruites: [] };
  registre.set(ID, {
    declaration: { ...vraiModule.declaration, manches: 4, dureeJeuSecondes: 300, dureeMaxSecondes: 330, retourAutorise: true, ...options.declaration },
    messages: S.objet({ v: S.nombre(0, 1000) }),
    bot: { question: () => null, repondre: () => [] },
    creer(ctx): InstanceMiniJeu {
      const n = trace.ctx.push(ctx);
      const ids = ctx.joueurs.map((j) => j.id);
      const faits = new Set<string>();
      const montrer = (etape: string): void => {
        ctx.tele.afficher({ instance: n, etape });
        for (const id of ids) ctx.telephone(id).afficher({ instance: n, etape });
      };
      return {
        demarrerIntro: () => montrer("intro"),
        demarrerJeu() {
          montrer("jeu");
          options.demarrerJeu?.(ctx, n);
        },
        recevoir(joueur, message) {
          trace.recus.push({ instance: n, joueur, message });
          options.recevoir?.(ctx);
          faits.add(joueur);
          if ([...ctx.presents()].every((id) => faits.has(id))) ctx.signaler.jeuTermine();
          return undefined;
        },
        joueurDeconnecte: () => undefined,
        joueurReconnecte: () => undefined,
        terminer: () => ({ classement: [...ids].reverse(), souvenirs: [souvenir(`instance ${n}`)] }),
        demarrerResultats: () => montrer("resultats"),
        detruire() {
          trace.detruites.push(n);
          options.detruire?.(ctx);
        },
      };
    },
  } as ModuleMiniJeu);
  return trace;
}

const souvenir = (titre: string): Souvenir => ({ genre: "dessin", titre, auteur: { pseudo: "Joueur1", couleur: "tomate" }, donnees: { traits: [] } });

let erreurs: MockInstance<typeof console.error>;
beforeEach(() => {
  erreurs = vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  registre.set(ID, vraiModule);
  delete process.env["BLINK_MINI_JEU"];
  vi.restoreAllMocks();
});

function etatPublic(banc: Banc): EtatPublic {
  return banc.rec.etats.at(-1)!;
}

/** Va jusqu’au film du mini-jeu ; `jusque: "entrainement"` le fait passer par tout le monde. */
function jouer(n: number, jusque: "film" | "entrainement", options: Parameters<typeof bancMiniJeu>[2] = {}): Banc {
  const { banc } = bancMiniJeu(ID, n, { ...options, entrainement: true });
  avancerJusqua(banc, () => banc.partie.s.phase === "mini_jeu" && banc.partie.s.presentation?.id === ID, 6 * 3600_000, 50);
  if (jusque === "entrainement") {
    passerTous(banc, FILM);
    expect(banc.partie.s.sousPhase).toBe("entrainement");
  }
  return banc;
}

function passerTous(banc: Banc, cle: string): void {
  for (const j of banc.partie.s.joueurs) if (!j.estBot && j.connecte) banc.partie.passer(j.id, cle);
}
const cleEntrainement = (banc: Banc): string => etatPublic(banc).miniJeu!.entrainement!.cle;

describe("la première fois", () => {
  it("film, entraînement d’une manche, puis vrai jeu avec une instance neuve et une autre graine", () => {
    const trace = poserFactice();
    const banc = jouer(3, "film");
    expect(etatPublic(banc)).toMatchObject({ sousPhase: "intro", presentation: { id: ID, titre: PRESENTATIONS[ID]!.titre } });
    passerTous(banc, FILM);
    expect(etatPublic(banc)).toMatchObject({ sousPhase: "entrainement", presentation: null, miniJeu: { entrainement: { passes: [], attendus: 3 } } });
    expect(trace.ctx).toHaveLength(1);
    expect(trace.ctx[0]).toMatchObject({ entrainement: true, manches: 1 });

    for (const id of ["j1", "j2", "j3"]) banc.partie.envoyerMiniJeu(id, { v: 1 });
    expect(etatPublic(banc).sousPhase).toBe("jeu");
    expect(etatPublic(banc).miniJeu?.entrainement ?? null).toBeNull();
    expect(trace.detruites).toEqual([1]);
    expect(trace.ctx).toHaveLength(2);
    expect(trace.ctx[1]).toMatchObject({ entrainement: false, manches: 4 });
    expect(trace.ctx[1]!.graine).not.toBe(trace.ctx[0]!.graine);
    expect(trace.ctx[1]!.graineSoiree).not.toBe(trace.ctx[0]!.graineSoiree);
  });

  it("le résultat, les souvenirs et les départs de l’entraînement sont jetés", () => {
    poserFactice();
    const banc = jouer(4, "entrainement");
    const albums: SouvenirsPartie[] = [];
    banc.partie.ecouteur.souvenirs = (a) => albums.push(a);
    banc.partie.deconnecter("j4");
    expect(banc.partie.s.miniJeu?.departs).toEqual(["j4"]);
    banc.partie.rejoindre("appareil-4");
    passerTous(banc, cleEntrainement(banc));
    expect(banc.partie.s.sousPhase).toBe("jeu");
    expect(banc.partie.s.miniJeu).toMatchObject({ departs: [], classement: null });
    expect(albums).toEqual([]);

    banc.horloge.avancer(1000);
    for (const id of ["j1", "j2", "j3", "j4"]) banc.partie.envoyerMiniJeu(id, { v: 1 });
    expect(banc.partie.s.sousPhase).toBe("resultats");
    expect(albums.flatMap((a) => a.souvenirs.map((s) => s.titre))).toEqual(["instance 2"]);
  });

  it("le passage au vrai jeu n’envoie qu’une vue par écran, sans éclair d’écran d’intro", () => {
    poserFactice();
    const banc = jouer(3, "entrainement");
    const avant = banc.rec.vues.length;
    passerTous(banc, cleEntrainement(banc));
    const vues = banc.rec.vues.slice(avant);
    expect(vues.map((v) => v.cible).sort()).toEqual(["j1", "j2", "j3", "tele"]);
    for (const v of vues) expect(v.vue).toEqual({ instance: 2, etape: "jeu" });
  });
});

describe("la fin de l’entraînement", () => {
  it("« Passer » demande tous les humains connectés du mini-jeu ; un départ recompte", () => {
    poserFactice();
    const banc = jouer(4, "entrainement");
    const cle = cleEntrainement(banc);
    for (const id of ["j1", "j2", "j3"]) banc.partie.passer(id, cle);
    expect(etatPublic(banc).miniJeu?.entrainement).toEqual({ cle, passes: ["j1", "j2", "j3"], attendus: 4 });
    banc.partie.deconnecter("j4");
    expect(banc.partie.s.sousPhase).toBe("jeu");
    expect(() => banc.partie.passer("j1", cle)).not.toThrow(); // appui tardif
    expect(banc.partie.s.sousPhase).toBe("jeu");
  });

  it("un entraînement que personne ne joue s’arrête seul au bout de 90 s", () => {
    poserFactice();
    const banc = jouer(3, "entrainement");
    expect(ENTRAINEMENT_MAX_MS).toBe(90_000);
    expect(banc.partie.s.phaseFinA).toBe(banc.horloge.maintenant() + 90_000);
    banc.horloge.avancer(89_900);
    expect(banc.partie.s.sousPhase).toBe("entrainement");
    banc.horloge.avancer(200);
    expect(banc.partie.s.sousPhase).toBe("jeu");
    expect(banc.partie.s.phaseFinA).toBeGreaterThan(banc.horloge.maintenant() + 200_000);
  });

  it("sans plus aucun humain connecté, l’entraînement finit seul et la partie continue", () => {
    poserFactice();
    const banc = jouer(3, "entrainement");
    for (const id of ["j1", "j2", "j3"]) banc.partie.deconnecter(id);
    banc.horloge.avancer(ENTRAINEMENT_MAX_MS);
    expect(banc.partie.s.sousPhase).not.toBe("entrainement");
  });
});

describe("rien ne fuit de l’entraînement dans le vrai jeu", () => {
  it("un appui parti juste avant la fin n’est pas reçu par le vrai jeu", () => {
    const trace = poserFactice();
    const banc = jouer(3, "entrainement");
    banc.partie.envoyerMiniJeu("j1", { v: 1 });
    passerTous(banc, cleEntrainement(banc));
    banc.partie.envoyerMiniJeu("j2", { v: 2 }); // en route au moment du changement
    expect(trace.recus.map((r) => r.instance)).toEqual([1]);
    banc.horloge.avancer(1000);
    banc.partie.envoyerMiniJeu("j2", { v: 3 });
    expect(trace.recus.at(-1)).toEqual({ instance: 2, joueur: "j2", message: { v: 3 } });
  });

  it("une instance d’entraînement jetée n’a plus aucun effet : vues, signaux, minuteurs", () => {
    let ancien: ContexteMiniJeu | null = null;
    let tics = 0;
    const trace = poserFactice({
      demarrerJeu(ctx, n) {
        if (n !== 1) return;
        ancien = ctx;
        ctx.horloge.apres(5000, () => void tics++);
      },
      detruire(ctx) {
        if (!ctx.entrainement) return;
        ctx.signaler.jeuTermine();
        ctx.tele.afficher({ instance: 1, etape: "fantôme" });
        ctx.horloge.apres(10, () => void tics++);
      },
    });
    const banc = jouer(3, "entrainement");
    passerTous(banc, cleEntrainement(banc));
    const avant = banc.rec.vues.length;
    ancien!.signaler.jeuTermine();
    ancien!.telephone("j1").afficher({ instance: 1, etape: "fantôme" });
    banc.horloge.avancer(10_000);
    expect(tics).toBe(0);
    expect(banc.rec.vues.slice(avant)).toEqual([]);
    expect(banc.rec.vues.some((v) => JSON.stringify(v.vue).includes("fantôme"))).toBe(false);
    expect(banc.partie.s.sousPhase).toBe("jeu");
    expect(trace.ctx).toHaveLength(2);
  });

  it("un joueur revenu pendant le vrai jeu reçoit la vue du vrai jeu", () => {
    poserFactice();
    const banc = jouer(3, "entrainement");
    passerTous(banc, cleEntrainement(banc));
    expect(banc.partie.miniJeuEnCours?.dernieresVues.get("j2")).toEqual({ instance: 2, etape: "jeu" });
    expect(banc.partie.miniJeuEnCours?.derniereVueTele).toEqual({ instance: 2, etape: "jeu" });
  });
});

describe("un module qui casse à l’entraînement", () => {
  for (const [nom, options] of [
    ["dans demarrerJeu", { demarrerJeu: (_: ContexteMiniJeu, n: number) => { if (n === 1) throw new Error("boum"); } }],
    ["dans un minuteur", { demarrerJeu: (ctx: ContexteMiniJeu, n: number) => { if (n === 1) ctx.horloge.apres(1000, () => { throw new Error("boum"); }); } }],
    ["dans detruire", { demarrerJeu: (ctx: ContexteMiniJeu, n: number) => { if (n === 1) ctx.signaler.jeuTermine(); }, detruire: (ctx: ContexteMiniJeu) => { if (ctx.entrainement) throw new Error("boum"); } }],
  ] as [string, Options][]) {
    it(`${nom} : journalisé, et le vrai jeu commence`, () => {
      poserFactice(options);
      const banc = jouer(3, "film");
      passerTous(banc, FILM);
      banc.horloge.avancer(1100);
      expect(banc.partie.s.sousPhase).toBe("jeu");
      expect(banc.partie.s.miniJeu?.annule).toBe(false);
      expect(erreurs).toHaveBeenCalled();
    });
  }

  it("dans recevoir : l’entraînement ou le vrai jeu continue, le tour n’est pas annulé", () => {
    poserFactice({ recevoir: (ctx) => { if (ctx.entrainement) throw new Error("boum"); } });
    const banc = jouer(3, "entrainement");
    expect(() => {
      try {
        banc.partie.envoyerMiniJeu("j1", { v: 1 });
      } catch {
        // le moteur peut refuser le message ; ce qui compte est la suite
      }
    }).not.toThrow();
    banc.horloge.avancer(ENTRAINEMENT_MAX_MS);
    expect(banc.partie.s.miniJeu?.annule).toBe(false);
    expect(banc.partie.s.sousPhase).toBe("jeu");
  });

  it("dans le vrai jeu aussi : le tour est annulé, comme avant", () => {
    poserFactice({ demarrerJeu: () => { throw new Error("boum"); } });
    const banc = jouer(3, "film");
    passerTous(banc, FILM);
    expect(banc.partie.s.miniJeu?.annule).toBe(true);
    expect(banc.partie.s.phase).not.toBe("mini_jeu");
  });
});

describe("quand il n’y a pas d’entraînement", () => {
  it("un jeu déjà joué : rappel de 7 s sans film, puis le jeu", () => {
    const trace = poserFactice();
    const { banc } = bancMiniJeu(ID, 3, { entrainement: true });
    banc.partie.s.historiqueMiniJeux = [ID];
    avancerJusquaSousPhase(banc, "intro");
    expect(banc.partie.s.presentation).toBeNull();
    expect(banc.partie.s.phaseFinA! - banc.horloge.maintenant()).toBeLessThanOrEqual(7000);
    expect(banc.partie.s.phaseFinA! - banc.horloge.maintenant()).toBeGreaterThan(6000);
    banc.horloge.avancer(7000);
    expect(banc.partie.s.sousPhase).toBe("jeu");
    expect(trace.ctx).toHaveLength(1);
    expect(trace.ctx[0]).toMatchObject({ entrainement: false, dejaJoue: true, manches: 4 });
  });

  it("des bots et des absents seulement : ni film ni entraînement n’arrêtent la partie", () => {
    const trace = poserFactice();
    const { banc } = bancMiniJeu(ID, 4, { humains: 1, botsActifs: true, entrainement: true });
    banc.partie.deconnecter("j1");
    avancerJusquaSousPhase(banc, "jeu");
    expect(trace.ctx.map((c) => c.entrainement)).toEqual([false]);
  });

  it("un redémarrage après l’entraînement ne rejoue ni le film ni l’entraînement", () => {
    poserFactice();
    const banc = jouer(3, "entrainement");
    passerTous(banc, cleEntrainement(banc));
    const etat = JSON.parse(JSON.stringify(banc.partie.instantaneArret())) as EtatMoteur;
    expect(etat.presentationsVues).toEqual(expect.arrayContaining([ID, `entrainement:${ID}`]));
    const trace = poserFactice();
    const h = new HorlogeSimulee();
    const reprise = Partie.restaurer({ code: "ABCD", horloge: h }, etat);
    for (const n of [1, 2, 3]) reprise.rejoindre(`appareil-${n}`);
    if (reprise.enPause) reprendre(reprise);
    h.avancer(8000);
    expect(reprise.s.sousPhase).toBe("jeu");
    expect(trace.ctx.at(-1)?.entrainement).toBe(false);
    expect(trace.ctx.some((c) => c.entrainement)).toBe(false);
  });
});

it("la pause gèle l’entraînement et refuse les votes", () => {
  poserFactice();
  const banc = jouer(3, "entrainement");
  const cle = cleEntrainement(banc);
  mettreEnPause(banc.partie, null);
  banc.horloge.avancer(10 * 60_000);
  expect(banc.partie.s.sousPhase).toBe("entrainement");
  expect(() => banc.partie.passer("j1", cle)).toThrow(/pause/);
  reprendre(banc.partie);
  passerTous(banc, cle);
  expect(banc.partie.s.sousPhase).toBe("jeu");
});
