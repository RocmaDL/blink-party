// Garanties du cœur des mini-jeux : durcissement des minuteurs, déclaration vérifiée, schémas, débit, vues,
// minimum de joueurs, bots, besoins de l’hôte, sélection forcée. Les mini-jeux d’essai sont posés dans le registre
// le temps d’un test.
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { ErreurJeu } from "../src/moteur/erreurs.js";
import { selectionnerMiniJeu } from "../src/moteur/mini-jeu-moteur.js";
import { REGISTRE_MINI_JEUX } from "../src/mini-jeux/index.js";
import { S, validerSchema } from "../src/mini-jeux/schema.js";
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
  joueursMax: 8,
  dureeJeuSecondes: 30,
  dureeMaxSecondes: 120,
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
    expect(verifierDeclaration({ ...declarationBase, joueursMax: 9 })[0]).toMatch(/joueursMax/);
    expect(verifierDeclaration({ ...declarationBase, dureeJeuSecondes: 151, dureeMaxSecondes: 240 })[0]).toMatch(/dureeJeuSecondes/);
    expect(verifierDeclaration({ ...declarationBase, dureeMaxSecondes: 241 })[0]).toMatch(/dureeMaxSecondes/);
    expect(verifierDeclaration({ ...declarationBase, dureeJeuSecondes: 100, dureeMaxSecondes: 120 })[0]).toMatch(/intro \+ jeu \+ résultats \(130 s\)/);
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
      second.banc.horloge.avancer(31_000);
      expect(second.banc.partie.s.miniJeu?.annule).toBe(true);
    } finally {
      second.fin();
    }
  });
});

describe("bots", () => {
  it("un bot passif n’est pas dans presents() ; un bot à stratégie y est et joue plusieurs messages", () => {
    const presents: string[][] = [];
    const recus: Record<string, number> = {};
    poser(moduleEssai({ id: "passif" }, { demarrerJeu: (ctx) => presents.push([...ctx.presents()]) }));
    poser(
      moduleEssai({ id: "actif" }, { demarrerJeu: (ctx) => presents.push([...ctx.presents()]), recevoir: (j) => void (recus[j] = (recus[j] ?? 0) + 1) }, {
        strategieBot: () => [{ apresMs: 1000, message: {} }, { apresMs: 2000, message: {} }, { apresMs: 3000, message: {} }],
      }),
    );
    for (const id of ["passif", "actif"]) {
      const { banc, fin } = bancMiniJeu(id, 3, { humains: 2, botsActifs: true });
      try {
        avancerJusquaSousPhase(banc, "jeu");
        banc.horloge.avancer(5000);
      } finally {
        fin();
      }
    }
    expect(presents[0]).toHaveLength(2); // humains seulement
    expect(presents[1]).toHaveLength(3);
    const bot = Object.keys(recus).find((id) => !["j1", "j2"].includes(id));
    expect(bot && recus[bot]).toBe(3);
  });
});
