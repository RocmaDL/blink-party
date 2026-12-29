// Essais d’un mini-jeu, écrits par son auteur et rangés par famille. Le banc les joue deux fois :
//   1. sur le vrai jeu : ils doivent réussir ;
//   2. sur des copies CASSÉES du jeu : chaque essai doit échouer au moins une fois.
// Un essai qui passe même quand le jeu est cassé ne vérifie rien : il est refusé. C’est ce qui empêche de gonfler un
// compteur de tests avec du vide.
import { expect } from "vitest";
import type { ContexteMiniJeu, IdJoueur, InstanceMiniJeu, ModuleMiniJeu } from "../../src/mini-jeux/contrat.js";
import type { Schema } from "../../src/mini-jeux/schema.js";
import { CRITERES } from "./criteres.js";
import { chargerEcrans, rendreHtml, texteDe } from "./ecrans.js";
import { PartieEssai, type OptionsPartie } from "./partie-essai.js";

export interface TableEssai {
  /** Une partie à `n` joueurs, déjà dans la phase jeu (sauf `{ intro: true }`). */
  partie(n: number, options?: OptionsPartie): PartieEssai;
}

export type Essai = (t: TableEssai) => void | Promise<void>;
export type EssaisFamille = Record<string, Essai>;

export const FAMILLES = ["regle", "score", "departage", "messages", "bots", "absences", "reconnexion", "bornes", "temps", "secret", "rendu"] as const;
export type Famille = (typeof FAMILLES)[number];

export interface EssaisMiniJeu<Vue = never, Reponse = never> extends Record<Exclude<Famille, "rendu">, EssaisFamille> {
  /**
   * Le meilleur message possible à cet instant (le joueur parfait), ou `null` s’il n’y a rien à envoyer. Il sert
   * d’étalon pour mesurer les bots, les temps morts et les retours à l’écran.
   */
  parfait(ctx: { vue: Vue; reponse: Reponse; joueur: IdJoueur; maintenant: number }): unknown;
  /** Essais des écrans. Un jeu en iframe n’a pas d’écran React : écrire la raison à la place des essais. */
  rendu: EssaisFamille | { sansEcranReact: string };
  /** Le temps EST le jeu (mèche qui brûle, extrait qui défile…) : écrire pourquoi une action peut durer moins de 60 s. */
  delaisCourts?: string;
  /** Les choix des joueurs sont publics pendant la question (enchères, vote à main levée…) : écrire pourquoi. */
  choixPublics?: string;
  /**
   * Aucun message n’est « le bon » : tout dépend de ce que les autres feront au même moment (bluff, dilemme). Écrire pourquoi.
   * `parfait` est alors un joueur qui lit la table. Au lieu de gagner 90 % des parties, il doit gagner nettement plus que sa
   * part, et battre un joueur qui répond au hasard.
   */
  sansBonneReponse?: {
    raison: string;
    /** Un message au hasard, accepté par le jeu à cet instant, ou `null` s’il n’y a rien à envoyer. */
    hasard(ctx: { vue: Vue; joueur: IdJoueur; tirer: () => number }): unknown;
  };
  /**
   * Un joueur connaît la réponse par règle (celui qui dessine le mot, qui le mime…) : dire si cette vue est la sienne. Son
   * téléphone ne compte alors pas comme une fuite. La télé et tous les autres restent contrôlés, et un seul téléphone au
   * plus peut être au courant à la fois.
   */
  saitLaReponse?(vue: Vue): boolean;
}

interface Exigence {
  titre: string;
  minimum: number;
  pourquoi: string;
  casses: string[];
}

/** Façons de casser le jeu que chaque famille doit voir. */
const CASSES_PAR_FAMILLE: Record<Famille, string[]> = {
  regle: ["sourd"],
  score: ["scores-inverses", "chiffres-faux"],
  departage: ["departage-inverse"],
  messages: ["refus-muets", "schema-permissif"],
  bots: ["bot-muet", "bot-incoherent"],
  absences: ["depart-qui-plante", "attend-les-absents"],
  reconnexion: ["retour-refuse", "retour-qui-plante"],
  bornes: ["dernier-oublie-min", "dernier-oublie-max"],
  temps: ["fin-fausse", "minuteurs-morts"],
  secret: ["fuite-reponse", "fuite-choix"],
  rendu: ["ecrans-vides"],
};

/** Ce que chaque famille doit prouver, et le nombre minimal d’essais, avec sa raison : lu dans la liste des critères. */
export const EXIGENCES = Object.fromEntries(
  FAMILLES.map((f): [Famille, Exigence] => {
    const c = CRITERES.find((x) => x.famille === f);
    if (!c?.minimum || !c.pourquoi) throw new Error(`scripts/mini-jeu/criteres.json : critère « essais-${f} » absent ou incomplet`);
    return [f, { titre: c.titre, minimum: c.minimum, pourquoi: c.pourquoi, casses: CASSES_PAR_FAMILLE[f] }];
  }),
) as Record<Famille, Exigence>;

// ---------- Jeux cassés ----------

interface Casse {
  /** Ce qui est cassé, dit à l’auteur quand aucun de ses essais ne le voit. */
  dit: string;
  /** Ne s’applique que si le jeu se sert de cette partie du contrat. */
  si?: keyof Usages;
  casser(m: ModuleMiniJeu): ModuleMiniJeu;
}

export interface Usages {
  presents: boolean;
  minuteurs: boolean;
  classer: boolean;
  reponse: boolean;
}

function envelopper(
  m: ModuleMiniJeu,
  options: { ctx?: (ctx: ContexteMiniJeu) => Partial<ContexteMiniJeu>; inst?: (inst: InstanceMiniJeu, ctx: ContexteMiniJeu) => Partial<InstanceMiniJeu>; module?: Partial<ModuleMiniJeu> },
): ModuleMiniJeu {
  return {
    ...m,
    ...options.module,
    creer(ctx) {
      const c = options.ctx ? { ...ctx, ...options.ctx(ctx) } : ctx;
      const inst = m.creer(c);
      // `instance` peut être une classe : on remplace des méthodes sans perdre son prototype.
      if (options.inst) for (const [nom, fn] of Object.entries(options.inst(lierInstance(inst), c))) Object.defineProperty(inst, nom, { value: fn, configurable: true, writable: true });
      return inst;
    },
  };
}

/** Copie des méthodes d’origine, liées à l’instance, pour les appeler depuis leurs remplaçantes. */
function lierInstance(inst: InstanceMiniJeu): InstanceMiniJeu {
  const copie: Record<string, unknown> = {};
  for (const nom of ["demarrerIntro", "demarrerJeu", "recevoir", "joueurDeconnecte", "joueurReconnecte", "bonneReponse", "terminer", "demarrerResultats", "detruire"] as const) {
    const fn = inst[nom] as ((...a: unknown[]) => unknown) | undefined;
    if (fn) copie[nom] = fn.bind(inst);
  }
  return copie as unknown as InstanceMiniJeu;
}

function decalerNombres(v: unknown): unknown {
  if (typeof v === "number") return v + 7;
  if (Array.isArray(v)) return v.map(decalerNombres);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, decalerNombres(x)]));
  return v;
}

function vuesModifiees(ctx: ContexteMiniJeu, changer: (vue: unknown, cible: string) => unknown): Partial<ContexteMiniJeu> {
  return {
    tele: { afficher: (v) => ctx.tele.afficher(changer(v, "tele")) },
    telephone: (id) => ({ afficher: (v) => ctx.telephone(id).afficher(changer(v, id)) }),
  };
}

const ACCEPTE_TOUT: Schema = { type: "tout" };

const ajouter = (vue: unknown, champs: Record<string, unknown>): unknown => (vue && typeof vue === "object" ? { ...vue, ...champs } : vue);

function sansSchemaDeVues(m: ModuleMiniJeu): ModuleMiniJeu {
  return { ...m, vues: undefined };
}

function dernierOublie(borne: "joueursMin" | "joueursMax"): (m: ModuleMiniJeu) => ModuleMiniJeu {
  return (m) =>
    envelopper(m, {
      ctx: (ctx) => {
        if (ctx.joueurs.length !== m.declaration[borne]) return {};
        const joueurs = ctx.joueurs.slice(0, -1);
        return { joueurs, nombreJoueurs: joueurs.length, classer: (scores, d) => ctx.classer(scores, d).slice(0, -1) };
      },
    });
}

export const CASSES: Record<string, Casse> = {
  sourd: { dit: "le jeu ignore tous les messages", casser: (m) => envelopper(m, { inst: () => ({ recevoir: () => undefined }) }) },
  "scores-inverses": {
    dit: "le classement est à l’envers",
    si: "classer",
    casser: (m) => envelopper(m, { ctx: (ctx) => ({ classer: (scores, d) => ctx.classer(new Map([...scores].map(([id, s]) => [id, -s])), d) }) }),
  },
  "chiffres-faux": {
    dit: "tous les nombres de l’écran des résultats sont faux de 7",
    casser: (m) =>
      sansSchemaDeVues(
        envelopper(m, {
          ctx: (ctx) => vuesModifiees(ctx, (v) => (finis.has(ctx.alea) ? decalerNombres(v) : v)),
          inst: (inst, ctx) => ({
            demarrerResultats: () => {
              finis.add(ctx.alea);
              inst.demarrerResultats();
            },
          }),
        }),
      ),
  },
  "departage-inverse": {
    dit: "à égalité, c’est le mauvais joueur qui passe devant",
    si: "classer",
    casser: (m) =>
      envelopper(m, {
        ctx: (ctx) => {
          // `classer` sans score rend le tirage au sort du tour : le dernier recours, à l’envers lui aussi.
          const tirage = ctx.classer(new Map());
          return { classer: (scores, d) => ctx.classer(scores, (a, b) => -(d?.(a, b) ?? 0) || tirage.indexOf(b) - tirage.indexOf(a)) };
        },
      }),
  },
  "refus-muets": { dit: "les refus du jeu ne disent plus rien au joueur", casser: (m) => envelopper(m, { inst: (inst) => ({ recevoir: (j, msg) => void inst.recevoir(j, msg) }) }) },
  "schema-permissif": { dit: "le schéma `messages` laisse tout passer", casser: (m) => ({ ...m, messages: ACCEPTE_TOUT }) },
  "bot-muet": { dit: "les bots n’envoient rien", casser: (m) => ({ ...m, bot: { question: (v) => m.bot.question(v), repondre: () => [] } }) },
  "bot-incoherent": {
    dit: "les bots envoient n’importe quoi",
    casser: (m) => ({ ...m, bot: { question: (v) => m.bot.question(v), repondre: (ctx) => [...m.bot.repondre(ctx)].map((e) => ({ ...e, message: { nimporte: "quoi" } })) } }),
  },
  "depart-qui-plante": {
    dit: "le jeu plante quand un joueur part",
    casser: (m) =>
      envelopper(m, {
        inst: () => ({
          joueurDeconnecte: () => {
            throw new Error("casse du banc : départ");
          },
        }),
      }),
  },
  "attend-les-absents": { dit: "le jeu attend des joueurs partis", si: "presents", casser: (m) => envelopper(m, { ctx: (ctx) => ({ presents: () => new Set(ctx.joueurs.map((j) => j.id)) }) }) },
  "retour-refuse": {
    dit: "un joueur revenu ne peut plus jouer (ou l’inverse, si ton jeu interdit le retour)",
    casser: (m) => ({ ...m, declaration: { ...m.declaration, retourAutorise: !m.declaration.retourAutorise } }),
  },
  "retour-qui-plante": {
    dit: "le jeu plante quand un joueur revient",
    casser: (m) =>
      envelopper(m, {
        inst: () => ({
          joueurReconnecte: () => {
            throw new Error("casse du banc : retour");
          },
        }),
      }),
  },
  "dernier-oublie-min": { dit: "à joueursMin, le dernier joueur est oublié", casser: dernierOublie("joueursMin") },
  "dernier-oublie-max": { dit: "à joueursMax, le dernier joueur est oublié", casser: dernierOublie("joueursMax") },
  "fin-fausse": { dit: "ctx.finJeuA() annonce une fin 60 s trop tard", casser: (m) => envelopper(m, { ctx: (ctx) => ({ finJeuA: () => (ctx.finJeuA() === null ? null : (ctx.finJeuA() as number) + 60_000) }) }) },
  "minuteurs-morts": {
    dit: "les minuteurs du jeu ne se déclenchent jamais",
    si: "minuteurs",
    casser: (m) => envelopper(m, { ctx: (ctx) => ({ horloge: { maintenant: () => ctx.horloge.maintenant(), apres: () => ({ annuler: () => undefined }) } }) }),
  },
  "fuite-reponse": {
    dit: "la bonne réponse part dans les vues des téléphones",
    si: "reponse",
    casser: (m) =>
      sansSchemaDeVues(
        envelopper(m, {
          ctx: (ctx) => ({ ...vuesModifiees(ctx, (v, cible) => (cible === "tele" ? v : ajouter(v, { fuite: instances.get(ctx.alea)?.bonneReponse?.() }))) }),
          inst: (inst, ctx) => {
            instances.set(ctx.alea, inst);
            return {};
          },
        }),
      ),
  },
  "fuite-choix": {
    dit: "les choix des autres joueurs partent dans les vues",
    casser: (m) => {
      const recus = new WeakMap<object, unknown[]>();
      return sansSchemaDeVues(
        envelopper(m, {
          ctx: (ctx) => {
            const liste: unknown[] = [];
            recus.set(ctx.alea, liste);
            return vuesModifiees(ctx, (v) => ajouter(v, { choix: [...liste] }));
          },
          inst: (inst, ctx) => ({
            recevoir: (j, msg) => {
              recus.get(ctx.alea)?.push(msg);
              return inst.recevoir(j, msg);
            },
          }),
        }),
      );
    },
  },
  "ecrans-vides": { dit: "les écrans ne reçoivent aucune vue", casser: (m) => ({ ...m }) },
};

// Repères propres à chaque partie, rangés par générateur de hasard : le seul objet que partagent le contexte d’origine
// et sa copie cassée.
const finis = new WeakSet<object>();
const instances = new WeakMap<object, InstanceMiniJeu>();

// ---------- Exécution ----------

/** Table d’essai : elle compte les parties et rend les vrais écrans (ou des écrans sans vue, pour la casse du rendu). */
export class Table implements TableEssai {
  parties = 0;

  constructor(
    private readonly module: ModuleMiniJeu,
    private readonly ecransVides = false,
  ) {}

  partie(n: number, options: OptionsPartie = {}): PartieEssai {
    this.parties++;
    return new PartieEssai(this.module, n, options, async (cible, vue, partie) => {
      const ecrans = await chargerEcrans(this.module.declaration.id);
      if (!ecrans) throw new Error("ce mini-jeu n’a pas d’écran React");
      return texteDe(rendreHtml(ecrans, cible, this.ecransVides ? null : vue, partie));
    });
  }
}

/** Joue l’essai sur une copie cassée : `true` si l’essai échoue, donc s’il voit la casse. */
export async function voitLaCasse(essai: Essai, m: ModuleMiniJeu, nom: string): Promise<boolean> {
  const table = new Table(CASSES[nom]!.casser(m), nom === "ecrans-vides");
  try {
    await essai(table);
    return false;
  } catch {
    return true;
  }
}

/** Ce dont le jeu se sert, relevé sur une partie complète : une casse ne vaut que pour ce qui sert. */
export function releverUsages(m: ModuleMiniJeu): Usages {
  const u: Usages = { presents: false, minuteurs: false, classer: false, reponse: false };
  const temoin = envelopper(m, {
    ctx: (ctx) => ({
      presents: () => {
        u.presents = true;
        return ctx.presents();
      },
      classer: (s, d) => {
        u.classer = true;
        return ctx.classer(s, d);
      },
      horloge: {
        maintenant: () => ctx.horloge.maintenant(),
        apres: (ms, r) => {
          u.minuteurs = true;
          return ctx.horloge.apres(ms, r);
        },
      },
    }),
  });
  const p = new PartieEssai(temoin, m.declaration.joueursMin, { humains: 1 });
  p.jusqua(() => {
    if (p.reponse() !== undefined) u.reponse = true;
    return p.etat.sousPhase !== "jeu";
  }, "la fin du jeu");
  return u;
}

/** Joue un essai sur le vrai jeu, en exigeant une partie et au moins une vérification. */
export async function jouerEssai(essai: Essai, m: ModuleMiniJeu): Promise<void> {
  const table = new Table(m);
  const avant = expect.getState().assertionCalls;
  await essai(table);
  if (table.parties === 0) throw new Error("Essai vide : il ne lance aucune partie (t.partie(3)).");
  if (expect.getState().assertionCalls === avant) throw new Error("Essai vide : il ne vérifie rien (aucun expect).");
}
