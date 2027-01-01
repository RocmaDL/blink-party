// Garanties du cœur des mini-jeux : durcissement des minuteurs, déclaration vérifiée, schémas, débit, vues,
// minimum de joueurs, bots, besoins de l’hôte, sélection forcée. Les mini-jeux d’essai sont posés dans le registre
// le temps d’un test.
import { preparerConfier } from "../src/moteur/secours.js";
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { ErreurJeu } from "../src/moteur/erreurs.js";
import { selectionnerMiniJeu } from "../src/moteur/mini-jeu-moteur.js";
import { REGISTRE_MINI_JEUX } from "../src/mini-jeux/index.js";
import { S, validerSchema } from "../src/mini-jeux/schema.js";
import { issueDuClassement } from "../src/mini-jeux/classement.js";
import { creerRegistre, verifierDeclaration } from "../src/mini-jeux/verification.js";
import type { ContexteMiniJeu, DeclarationMiniJeu, InstanceMiniJeu, ModuleMiniJeu } from "../src/mini-jeux/contrat.js";
import { compteJuste } from "../src/mini-jeux/compte-juste.js";
import { avancerJusqua, creerBanc, type Banc } from "./aides.js";
import { avancerJusquaSousPhase, bancMiniJeu } from "./aides-mini-jeu.js";

const registre = REGISTRE_MINI_JEUX as Map<string, ModuleMiniJeu>;
/** Registre réel au chargement du fichier : restauré après chaque test, quel que soit le nombre de jeux. */
const registreInitial = new Map(registre);

const declarationBase: DeclarationMiniJeu = {
  contrat: 1,
  id: "essai-coeur",
  nom: { fr: "Essai" },
  regleEnUnePhrase: { fr: "Une règle." },
  rappelEnUnePhrase: { fr: "Un rappel." },
  joueursMin: 3,
  joueursMax: 10,
  dureeJeuSecondes: 300,
  dureeMaxSecondes: 330,
  retourAutorise: true,
  regleDepartage: { fr: "L’ordre d’arrivée." },
  besoins: [],
  contenuRenouvelable: false,
};

interface Crochets {
  creer?(ctx: ContexteMiniJeu): void;
  demarrerJeu?(ctx: ContexteMiniJeu): void;
  recevoir?(joueur: string, message: unknown): void;
  joueurDeconnecte?(): void;
  afficherAuJeu?(ctx: ContexteMiniJeu): void;
}

/** Mini-jeu d’essai : tout le monde répond { v }, classement dans l’ordre des joueurs. */
function moduleEssai(decl: Partial<DeclarationMiniJeu>, crochets: Crochets = {}, extra: Partial<ModuleMiniJeu> = {}): ModuleMiniJeu {
  return {
    declaration: { ...declarationBase, ...decl },
    creer(ctx): InstanceMiniJeu {
      crochets.creer?.(ctx);
      const ids = ctx.joueurs.map((j) => j.id);
      const vus = new Set<string>();
      let jeu = false;
      return {
        demarrerIntro: () => ctx.tele.afficher({ etape: "intro" }),
        demarrerJeu() {
          jeu = true;
          crochets.demarrerJeu?.(ctx);
          crochets.afficherAuJeu?.(ctx);
        },
        recevoir(joueur, message) {
          if (!jeu) return "Hors phase.";
          crochets.recevoir?.(joueur, message);
          vus.add(joueur);
          if ([...ctx.presents()].every((id) => vus.has(id))) ctx.signaler.jeuTermine();
          return undefined;
        },
        joueurDeconnecte() {
          crochets.joueurDeconnecte?.();
        },
        joueurReconnecte: () => undefined,
        terminer: () => ({ classement: ids }),
        demarrerResultats: () => ctx.tele.afficher({ etape: "resultats" }),
        detruire: () => undefined,
      };
    },
    messages: S.objet({ v: S.nombre(0, 1000) }, { facultatifs: ["v"] }),
    bot: { question: () => null, repondre: () => [] },
    ...extra,
  };
}

let erreurs: MockInstance<typeof console.error>;
let avertissements: MockInstance<typeof console.warn>;
const posés: string[] = [];

function poser(m: ModuleMiniJeu): void {
  registre.set(m.declaration.id, m);
  posés.push(m.declaration.id);
}

beforeEach(() => {
  erreurs = vi.spyOn(console, "error").mockImplementation(() => undefined);
  avertissements = vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  posés.splice(0);
  registre.clear();
  for (const [id, m] of registreInitial) registre.set(id, m);
  delete process.env["BLINK_MINI_JEU"];
  vi.restoreAllMocks();
});

describe("schémas", () => {
  it("valident objets, chaînes, nombres, énumérations et tableaux bornés", () => {
    const schema = S.objet({ nom: S.chaine(5), n: S.entier(0, 9), c: S.enum("a", "b"), l: S.tableau(S.nombre(0, 1), 2) }, { facultatifs: ["l"] });
    expect(validerSchema(schema, { nom: "abc", n: 3, c: "a" })).toBeNull();
    expect(validerSchema(schema, { nom: "abcdef", n: 3, c: "a" })).toMatch(/trop long/);
    expect(validerSchema(schema, { nom: "a", n: 1.5, c: "a" })).toMatch(/entier/);
    expect(validerSchema(schema, { nom: "a", n: 10, c: "a" })).toMatch(/hors de/);
    expect(validerSchema(schema, { nom: "a", n: 1, c: "z" })).toMatch(/non autorisée/);
    expect(validerSchema(schema, { nom: "a", n: 1, c: "a", l: [0, 1, 1] })).toMatch(/trop d’éléments/);
    expect(validerSchema(schema, { nom: "a", n: 1, c: "a", en_trop: 1 })).toMatch(/champ inconnu/);
    expect(validerSchema(schema, { n: 1, c: "a" })).toMatch(/champ manquant/);
    expect(validerSchema(schema, null)).toMatch(/objet/);
    expect(validerSchema(schema, [])).toMatch(/objet/);
    expect(validerSchema(S.nombre(0, 1), Number.NaN)).toMatch(/fini/);
    expect(validerSchema(schema, JSON.parse('{"__proto__":{"x":1},"nom":"a","n":1,"c":"a"}'))).toMatch(/champ inconnu/);
  });
});

describe("déclaration vérifiée à l’enregistrement", () => {
  it("accepte compte-juste et refuse une déclaration invalide avec un message clair", () => {
    expect(verifierDeclaration(compteJuste.declaration)).toEqual([]);
    expect(verifierDeclaration({ ...declarationBase, joueursMin: 2 })[0]).toMatch(/joueursMin/);
    expect(verifierDeclaration({ ...declarationBase, joueursMax: 11 })[0]).toMatch(/joueursMax/);
    expect(verifierDeclaration({ ...declarationBase, dureeJeuSecondes: 29 })[0]).toMatch(/dureeJeuSecondes.*trop court/);
    expect(verifierDeclaration({ ...declarationBase, dureeJeuSecondes: 901, dureeMaxSecondes: 930 })[0]).toMatch(/dureeJeuSecondes.*trop long/);
    expect(verifierDeclaration({ ...declarationBase, dureeMaxSecondes: 931 })[0]).toMatch(/dureeMaxSecondes/);
    expect(verifierDeclaration({ ...declarationBase, manches: 0 })[0]).toMatch(/manches/);
    expect(verifierDeclaration({ ...declarationBase, manches: 13 })[0]).toMatch(/manches/);
    expect(verifierDeclaration({ ...declarationBase, manches: 2.5 })[0]).toMatch(/manches/);
    expect(verifierDeclaration({ ...declarationBase, dureeMaxSecondes: 320 })[0]).toMatch(/intro \+ jeu \+ résultats \(330 s\)/);
    expect(verifierDeclaration({ ...declarationBase, id: "Mauvais Id" })[0]).toMatch(/kebab/);
    expect(verifierDeclaration({ ...declarationBase, absent: "x" as never })[0]).toMatch(/absent/);
    expect(verifierDeclaration({ ...declarationBase, contrat: 2 as never })[0]).toMatch(/contrat/);
    expect(verifierDeclaration({ ...declarationBase, besoins: ["telepathie" as never] })[0]).toMatch(/besoins/);
  });
  it("refuse un module invalide ou en double au registre", () => {
    expect(() => creerRegistre([moduleEssai({ joueursMin: 1 })])).toThrow(/refusé à l’enregistrement/);
    expect(() => creerRegistre([compteJuste, compteJuste])).toThrow(/déjà enregistré/);
    expect(creerRegistre([moduleEssai({})]).size).toBe(1);
  });
});

describe("sélection : besoins de l’hôte et sélection forcée", () => {
  it("tire un jeu à saisie de texte, jamais un jeu qui exige la caméra", () => {
    const { banc, fin } = bancMiniJeu("compte-juste", 3);
    try {
      registre.clear(); // seuls les jeux d’essai restent en lice
      poser(moduleEssai({ id: "texte", besoins: ["saisieTexte", "audioTele"] }));
      expect(selectionnerMiniJeu(banc.partie, 3)?.declaration.id).toBe("texte");
      registre.delete("texte");
      poser(moduleEssai({ id: "camera", besoins: ["camera"] }));
      expect(selectionnerMiniJeu(banc.partie, 3)).toBeNull();
    } finally {
      fin();
    }
  });

  it("un jeu pas encore joué passe avant les autres, et jamais deux fois de suite le même", () => {
    const { banc, fin } = bancMiniJeu("compte-juste", 3);
    try {
      registre.clear();
      for (const id of ["un", "deux", "trois"]) poser(moduleEssai({ id }));
      const joues: string[] = [];
      for (let i = 0; i < 9; i++) {
        banc.partie.s.historiqueMiniJeux = [...joues];
        joues.push(selectionnerMiniJeu(banc.partie, 3)?.declaration.id ?? "aucun");
      }
      for (const debut of [0, 3, 6]) expect(new Set(joues.slice(debut, debut + 3)).size).toBe(3);
      joues.slice(1).forEach((id, i) => expect(id).not.toBe(joues[i]));
      // Un jeu ajouté en cours de soirée est tiré tout de suite.
      poser(moduleEssai({ id: "nouveau" }));
      banc.partie.s.historiqueMiniJeux = [...joues];
      expect(selectionnerMiniJeu(banc.partie, 3)?.declaration.id).toBe("nouveau");
    } finally {
      fin();
    }
  });

  it("ne tire pas un jeu qui a besoin du son quand le Capitaine a coupé le son de la télé", () => {
    const { banc, fin } = bancMiniJeu("compte-juste", 3);
    try {
      registre.clear();
      poser(moduleEssai({ id: "audio", besoins: ["audioTele"] }));
      expect(selectionnerMiniJeu(banc.partie, 3)?.declaration.id).toBe("audio");
      banc.partie.s.sonTele = false;
      expect(selectionnerMiniJeu(banc.partie, 3)).toBeNull();
      poser(moduleEssai({ id: "muet", besoins: [] }));
      expect(selectionnerMiniJeu(banc.partie, 3)?.declaration.id).toBe("muet");
    } finally {
      fin();
    }
  });

  it("BLINK_MINI_JEU force le jeu ; un identifiant inconnu est ignoré avec un avertissement", () => {
    const banc = creerBanc({ humains: 3 });
    poser(moduleEssai({ id: "autre" }));
    process.env["BLINK_MINI_JEU"] = "autre";
    expect(selectionnerMiniJeu(banc.partie, 3)?.declaration.id).toBe("autre");
    process.env["BLINK_MINI_JEU"] = "nexiste-pas";
    expect(selectionnerMiniJeu(banc.partie, 3)).not.toBeNull();
    expect(avertissements).toHaveBeenCalledWith(expect.stringContaining("identifiant inconnu"));
  });
});

describe("durcissement : aucune exception ne remonte d’un minuteur", () => {
  it("une exception dans un minuteur du mini-jeu annule le tour sans arrêter le serveur", () => {
    poser(moduleEssai({ id: "minuteur-casse" }, { demarrerJeu: (ctx) => void ctx.horloge.apres(1000, () => { throw new Error("boum"); }) }));
    const { banc, fin } = bancMiniJeu("minuteur-casse", 3);
    try {
      avancerJusquaSousPhase(banc, "jeu");
      expect(() => banc.horloge.avancer(2000)).not.toThrow();
      expect(banc.partie.s.miniJeu?.annule).toBe(true);
      expect(banc.partie.s.phase).not.toBe("mini_jeu");
      expect(erreurs).toHaveBeenCalled();
    } finally {
      fin();
    }
  });

  it("une exception dans la création ou dans un minuteur de bot est rattrapée", () => {
    poser(moduleEssai({ id: "creation-cassee" }, { creer: () => { throw new Error("création"); } }));
    const { banc, fin } = bancMiniJeu("creation-cassee", 3);
    try {
      avancerJusqua(banc, () => banc.partie.s.miniJeu?.id === "creation-cassee", 6 * 3600_000, 50);
      expect(banc.partie.s.miniJeu?.annule).toBe(true);
    } finally {
      fin();
    }
  });

  it("une exception dans un minuteur du moteur est journalisée (salle, phase) et la partie repart", () => {
    const { banc, fin } = bancMiniJeu("compte-juste", 3);
    try {
      expect(banc.partie.s.phase).not.toBe("lobby");
      const phase = banc.partie.s.phase;
      banc.partie.planifier(100, () => { throw new Error("moteur"); });
      expect(() => banc.horloge.avancer(200)).not.toThrow();
      expect(erreurs).toHaveBeenCalledWith(expect.stringContaining(`salle ${banc.partie.s.code}, phase ${phase}`), expect.any(Error));
      // La partie n’est pas restée bloquée : elle continue jusqu’au mini-jeu puis au-delà.
      avancerJusquaSousPhase(banc, "jeu");
      expect(banc.partie.s.miniJeu?.id).toBe("compte-juste");
    } finally {
      fin();
    }
  });

  it("une exception du moteur pendant un mini-jeu annule le tour", () => {
    const { banc, fin } = bancMiniJeu("compte-juste", 3);
    try {
      avancerJusquaSousPhase(banc, "jeu");
      banc.partie.planifier(100, () => { throw new Error("moteur"); });
      expect(() => banc.horloge.avancer(200)).not.toThrow();
      expect(banc.partie.s.miniJeu?.annule).toBe(true);
    } finally {
      fin();
    }
  });

  it("une exception dans joueurDeconnecte est journalisée et le jeu continue", () => {
    poser(moduleEssai({ id: "deco-cassee" }, { joueurDeconnecte: () => { throw new Error("deco"); } }));
    const { banc, fin } = bancMiniJeu("deco-cassee", 4);
    try {
      avancerJusquaSousPhase(banc, "jeu");
      expect(() => banc.partie.deconnecter("j4")).not.toThrow();
      expect(erreurs).toHaveBeenCalledWith(expect.stringContaining("joueurDeconnecte"), expect.any(Error));
      expect(banc.partie.s.miniJeu?.annule).toBe(false);
    } finally {
      fin();
    }
  });
});

describe("messages : taille, débit, schéma", () => {
  it("refuse hors du jeu, plus de 2 Ko et ce qui ne respecte pas le schéma, avant recevoir", () => {
    const recus: unknown[] = [];
    poser(moduleEssai({ id: "schema" }, { recevoir: (_j, m) => recus.push(m) }, { messages: S.objet({ v: S.entier(0, 9) }) }));
    const { banc, fin } = bancMiniJeu("schema", 3);
    try {
      expect(() => banc.partie.envoyerMiniJeu("j1", { v: 1 })).toThrow(ErreurJeu); // pas encore en phase jeu
      avancerJusquaSousPhase(banc, "intro");
      expect(() => banc.partie.envoyerMiniJeu("j1", { v: 1 })).toThrow(/n’est pas en cours/);
      avancerJusquaSousPhase(banc, "jeu");
      for (const mauvais of [null, [], 42, "x", { v: "1" }, { v: 10 }, { v: 1, w: 2 }, { v: 1, s: "x".repeat(3000) }, "y".repeat(1_000_000), JSON.parse('{"__proto__":{"v":1}}')]) {
        expect(() => banc.partie.envoyerMiniJeu("j1", mauvais)).toThrow(ErreurJeu);
      }
      expect(recus).toEqual([]);
      banc.partie.envoyerMiniJeu("j1", { v: 2 });
      expect(recus).toEqual([{ v: 2 }]);
    } finally {
      fin();
    }
  });

  it("ignore au-delà de 10 messages par seconde et par joueur, et le journalise une seule fois", () => {
    let recus = 0;
    poser(moduleEssai({ id: "debit" }, { recevoir: () => void recus++ }));
    const { banc, fin } = bancMiniJeu("debit", 3);
    try {
      avancerJusquaSousPhase(banc, "jeu");
      for (let i = 0; i < 30; i++) banc.partie.envoyerMiniJeu("j1", { v: i });
      expect(recus).toBe(10);
      expect(avertissements.mock.calls.filter((c: unknown[]) => String(c[0]).includes("débit dépassé"))).toHaveLength(1);
      banc.horloge.avancer(1100);
      banc.partie.envoyerMiniJeu("j1", { v: 1 });
      expect(recus).toBe(11);
    } finally {
      fin();
    }
  });
});

describe("vues sortantes", () => {
  it("une vue non sérialisable, trop grosse ou hors schéma est journalisée et non envoyée ; le jeu continue", () => {
    const cyclique: Record<string, unknown> = {};
    cyclique["moi"] = cyclique;
    poser(
      moduleEssai(
        { id: "vues" },
        {
          afficherAuJeu: (ctx) => {
            ctx.tele.afficher(cyclique);
            ctx.tele.afficher({ gros: "x".repeat(20_000) });
            ctx.tele.afficher({ etape: "pas-prevue" });
            ctx.tele.afficher(undefined);
            ctx.telephone("j1").afficher({ etape: "jeu", ok: true });
          },
        },
        { vues: { tele: S.objet({ etape: S.enum("intro", "jeu", "resultats") }) } },
      ),
    );
    const { banc, fin } = bancMiniJeu("vues", 3);
    try {
      avancerJusquaSousPhase(banc, "jeu");
      const vues = banc.rec.vues.filter((v) => v.miniJeuId === "vues");
      expect(vues.some((v) => JSON.stringify(v.vue).includes("pas-prevue"))).toBe(false);
      expect(vues.some((v) => JSON.stringify(v.vue).includes("xxxx"))).toBe(false);
      expect(vues.some((v) => v.cible === "j1" && JSON.stringify(v.vue).includes("ok"))).toBe(true);
      expect(erreurs.mock.calls.filter((c: unknown[]) => String(c[0]).includes("vue refusée"))).toHaveLength(4);
      expect(banc.partie.s.miniJeu?.annule).toBe(false);
    } finally {
      fin();
    }
  });
});

describe("fin du jeu imposée et minimum de joueurs", () => {
  it("ctx.finJeuA() est connu dès le début du jeu et vaut la fin réelle (phaseFinA)", () => {
    let vue: number | null = null;
    let maintenant = 0;
    poser(moduleEssai({ id: "fin-reelle", dureeJeuSecondes: 20, dureeMaxSecondes: 40 }, { demarrerJeu: (ctx) => { vue = ctx.finJeuA(); maintenant = ctx.horloge.maintenant(); } }));
    const { banc, fin } = bancMiniJeu("fin-reelle", 3);
    try {
      avancerJusquaSousPhase(banc, "jeu");
      // Plafond 40 s − intro 15 s − résultats 15 s = 10 s (le moteur raccourcit la durée déclarée de 20 s).
      expect(vue).toBe(maintenant + 10_000);
      expect(banc.partie.s.phaseFinA).toBe(vue);
      banc.horloge.avancer(10_001);
      expect(banc.partie.s.sousPhase).toBe("resultats");
    } finally {
      fin();
    }
  });

  it("sans retour autorisé : sous le minimum, tour annulé tout de suite", () => {
    poser(moduleEssai({ id: "sans-retour", retourAutorise: false }));
    const { banc, fin } = bancMiniJeu("sans-retour", 3);
    try {
      avancerJusquaSousPhase(banc, "jeu");
      banc.partie.deconnecter("j3");
      expect(banc.partie.s.miniJeu?.annule).toBe(true);
      expect(banc.partie.s.phase).not.toBe("mini_jeu");
    } finally {
      fin();
    }
  });

  it("avec retour autorisé : le joueur qui revient évite l’annulation, sinon annulé à la fin du jeu", () => {
    poser(moduleEssai({ id: "avec-retour" }));
    const { banc, fin } = bancMiniJeu("avec-retour", 3);
    try {
      avancerJusquaSousPhase(banc, "jeu");
      banc.partie.deconnecter("j3");
      expect(banc.partie.s.miniJeu?.annule).toBe(false);
      banc.partie.rejoindre("appareil-3");
      banc.partie.envoyerMiniJeu("j1", {});
      banc.partie.envoyerMiniJeu("j2", {});
      banc.partie.envoyerMiniJeu("j3", {});
      expect(banc.partie.s.miniJeu?.annule).toBe(false);
      expect(banc.partie.s.miniJeu?.classement).toHaveLength(3);
    } finally {
      fin();
    }
    poser(moduleEssai({ id: "avec-retour-2" }));
    const second = bancMiniJeu("avec-retour-2", 3);
    try {
      avancerJusquaSousPhase(second.banc, "jeu");
      second.banc.partie.deconnecter("j3");
      second.banc.horloge.avancer(301_000);
      expect(second.banc.partie.s.miniJeu?.annule).toBe(true);
    } finally {
      second.fin();
    }
  });
});

describe("bots", () => {
  /** Partie à deux humains et un bot, avancée de `ms` dans la phase jeu. */
  function jouerAvecBot(id: string, ms: number): string {
    const { banc, fin } = bancMiniJeu(id, 3, { humains: 2, botsActifs: true });
    try {
      avancerJusquaSousPhase(banc, "jeu");
      banc.horloge.avancer(ms);
      return banc.partie.s.joueurs.find((j) => j.estBot)!.id;
    } finally {
      fin();
    }
  }

  it("un bot est dans presents(), voit la vue de son téléphone et joue plusieurs messages aux heures dites", () => {
    const presents: string[][] = [];
    const recus: { joueur: string; a: number }[] = [];
    let debut = 0;
    let heure = (): number => 0;
    poser(
      moduleEssai(
        { id: "actif" },
        {
          demarrerJeu: (ctx) => {
            presents.push([...ctx.presents()]);
            heure = () => ctx.horloge.maintenant();
            debut = heure();
            for (const j of ctx.joueurs) ctx.telephone(j.id).afficher({ etape: "jeu", pour: j.id });
          },
          recevoir: (joueur) => void recus.push({ joueur, a: heure() - debut }),
        },
        {
          bot: {
            question: (vue) => (vue as { etape: string }).etape,
            repondre: ({ vue, joueur, reponse }) => {
              expect((vue as { pour: string }).pour).toBe(joueur.id);
              expect(reponse).toBeUndefined();
              return [1000, 2000, 3000].map((apresMs) => ({ apresMs, message: {} }));
            },
          },
        },
      ),
    );
    const bot = jouerAvecBot("actif", 5000);
    expect(presents[0]).toHaveLength(3);
    expect(recus).toEqual([1000, 2000, 3000].map((a) => ({ joueur: bot, a })));
  });

  it("une nouvelle question annule les messages en attente ; une question déjà vue n’est pas rejouée", () => {
    const recus: unknown[] = [];
    const questions: string[] = [];
    poser(
      moduleEssai(
        { id: "questions" },
        {
          demarrerJeu: (ctx) => {
            const montrer = (q: string | null) => ctx.joueurs.forEach((j) => ctx.telephone(j.id).afficher({ q }));
            montrer("un");
            ctx.horloge.apres(1000, () => montrer("un"));
            ctx.horloge.apres(2000, () => montrer("deux"));
            ctx.horloge.apres(6000, () => montrer("un"));
          },
          recevoir: (_j, message) => void recus.push(message),
        },
        {
          messages: S.objet({ q: S.chaine(10) }),
          bot: {
            question: (vue) => (vue as { q: string | null }).q,
            repondre: ({ vue }) => {
              const q = (vue as { q: string }).q;
              questions.push(q);
              return [{ apresMs: 3000, message: { q } }];
            },
          },
        },
      ),
    );
    jouerAvecBot("questions", 12_000);
    expect(questions).toEqual(["un", "deux"]);
    expect(recus).toEqual([{ q: "deux" }]);
  });

  it("un bot en panne se tait et sort de presents() : le jeu est prévenu, le tour n’est pas annulé", () => {
    const departs: number[] = [];
    let presents = 0;
    poser(
      moduleEssai(
        { id: "panne" },
        { demarrerJeu: (ctx) => { ctx.joueurs.forEach((j) => ctx.telephone(j.id).afficher({ etape: "jeu" })); ctx.horloge.apres(500, () => void (presents = ctx.presents().size)); }, joueurDeconnecte: () => void departs.push(1) },
        {
          bot: {
            question: () => "q",
            repondre: () => {
              throw new Error("bot cassé");
            },
          },
        },
      ),
    );
    const { banc, fin } = bancMiniJeu("panne", 3, { humains: 2, botsActifs: true });
    try {
      avancerJusquaSousPhase(banc, "jeu");
      banc.horloge.avancer(1000);
      expect(departs).toHaveLength(1);
      expect(presents).toBe(2);
      expect(banc.partie.s.miniJeu?.annule).toBe(false);
      expect(erreurs.mock.calls.some((c: unknown[]) => String(c[0]).includes("le bot de « panne »"))).toBe(true);
    } finally {
      fin();
    }
  });

  /** Le premier joueur mène toujours ; l’écran des résultats montre le classement que le jeu a calculé. */
  const menePar = (premier: string): ModuleMiniJeu => {
    const m = moduleEssai({ id: "meneur" });
    return {
      ...m,
      creer(ctx) {
        let classement: string[] = [];
        return {
          ...m.creer(ctx),
          terminer: () => ({ classement: (classement = ctx.classer(new Map([[premier, 10]]))) }),
          demarrerResultats: () => ctx.tele.afficher({ etape: "resultats", classement }),
        };
      },
    };
  };

  it("un joueur parti en tête passe dernier, sur l’écran des résultats comme aux récompenses", () => {
    poser(menePar("j1"));
    const { banc, fin } = bancMiniJeu("meneur", 4);
    try {
      avancerJusquaSousPhase(banc, "jeu");
      banc.partie.deconnecter("j1");
      avancerJusquaSousPhase(banc, "resultats");
      const { miniJeu } = banc.partie.s;
      expect(miniJeu?.classement?.at(-1)).toBe("j1");
      expect(banc.partie.miniJeuEnCours?.derniereVueTele).toEqual({ etape: "resultats", classement: miniJeu?.classement });
    } finally {
      fin();
    }
  });

  it("un absent confié à un bot joue de nouveau pour de vrai : s’il mène, il gagne", () => {
    poser(menePar("j2"));
    const { banc, fin } = bancMiniJeu("meneur", 4);
    try {
      avancerJusquaSousPhase(banc, "jeu");
      banc.partie.deconnecter("j2");
      expect(banc.partie.s.miniJeu?.departs).toEqual(["j2"]);
      preparerConfier(banc.partie, "j2").appliquer();
      expect(banc.partie.s.miniJeu?.departs).toEqual([]);
      avancerJusquaSousPhase(banc, "resultats");
      expect(banc.partie.s.miniJeu?.classement?.[0]).toBe("j2");
    } finally {
      fin();
    }
  });

  it("un module sans bot est refusé à l’enregistrement, avec ce qu’il faut écrire", () => {
    const sansBot = { ...moduleEssai({ id: "sans-bot" }), bot: undefined } as unknown as ModuleMiniJeu;
    expect(() => creerRegistre([sansBot])).toThrow(/sans-bot.*refusé[\s\S]*bot : obligatoire[\s\S]*question: \(vue\)[\s\S]*repondre:/);
    const sansMessages = { ...moduleEssai({ id: "sans-forme" }), messages: undefined } as unknown as ModuleMiniJeu;
    expect(() => creerRegistre([sansMessages])).toThrow(/messages : schéma obligatoire/);
    const ancien = { ...moduleEssai({ id: "ancien" }), strategieBot: () => [] } as unknown as ModuleMiniJeu;
    expect(() => creerRegistre([ancien])).toThrow(/strategieBot : n’existe plus/);
  });
});

describe("issueDuClassement : ce que l’écran final dit des rangs", () => {
  const textes = { regle: "la règle", personne: "personne" };
  const issue = (scores: Record<string, number>, nul?: number) => issueDuClassement(new Map(Object.entries(scores)), 8, textes, nul);

  it("ne montre la règle de départage que si deux joueurs ont marqué autant", () => {
    expect(issue({ j1: 300, j2: 200, j3: 200 })).toEqual({ gagnant: true, departage: "la règle" });
    expect(issue({ j1: 300, j2: 200, j3: 100 })).toEqual({ gagnant: true, departage: null });
  });

  it("n’explique rien pour deux joueurs à zéro, ou absents des scores", () => {
    expect(issue({ j1: 300, j2: 0, j3: 0 })).toEqual({ gagnant: true, departage: null });
    expect(issue({ j1: 300 })).toEqual({ gagnant: true, departage: null });
  });

  it("dit quand personne n’a marqué, et compte un zéro gagné si le jeu le demande", () => {
    expect(issue({ j1: 0, j2: 0 })).toEqual({ gagnant: false, departage: "personne" });
    expect(issue({ j1: 0, j2: 0 }, Number.NEGATIVE_INFINITY)).toEqual({ gagnant: true, departage: "la règle" });
  });
});
