// Banc de conformité commun des mini-jeux : exécuté pour CHAQUE module du registre
// (tests/conformite-mini-jeux.test.ts) et réutilisable pour un module isolé. Tout passe par le vrai moteur
// (`Partie`) avec une horloge simulée qui exécute vraiment les minuteurs ; le mini-jeu est imposé par BLINK_MINI_JEU.
//
// POINT D’ACCROCHE : `verificationsSupplementaires` est appelé pour chaque module, dans son `describe`. Le lot web
// y ajoute les règles de DESIGN.md vérifiables par analyse des fichiers (tailles de texte, cibles tactiles, jaune
// réservé au Blink, mouvements en transform/opacity) : `verificationsSupplementaires.push((module) => { … })`.
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { ErreurJeu } from "../../src/moteur/erreurs.js";
import { REGISTRE_MINI_JEUX } from "../../src/mini-jeux/index.js";
import type { ModuleMiniJeu } from "../../src/mini-jeux/contrat.js";
import { PiloteBots } from "../../src/mini-jeux/pilote-bots.js";
import { chronoMiniJeu, versJoueurMiniJeu } from "../../src/moteur/mini-jeu-moteur.js";
import { DUREE_TOTALE_MAX_S, MESSAGE_MAX_OCTETS, VUE_MAX_OCTETS, verifierModule } from "../../src/mini-jeux/verification.js";
import { avancerJusqua, type Banc } from "../aides.js";
import { avancerJusquaSousPhase, bancMiniJeu, instanceTest } from "../aides-mini-jeu.js";

export const verificationsSupplementaires: ((module: ModuleMiniJeu) => void)[] = [];

const DOSSIER_JEUX = join(dirname(fileURLToPath(import.meta.url)), "../../src/mini-jeux");
const registre = REGISTRE_MINI_JEUX as Map<string, ModuleMiniJeu>;

export interface Parcours {
  banc: Banc;
  classement: string[] | null;
  annule: boolean;
  vues: { cible: string; miniJeuId: string; vue: unknown }[];
  refus: ErreurJeu[];
}

export type Perturbation = (banc: Banc, etape: "intro" | "jeu" | "milieu" | "resultats", humains: string[]) => void;

/**
 * Joue un mini-jeu complet par le moteur avec `n` joueurs (`humains` humains, les autres bots). Les humains sont joués
 * par le bot du jeu, montré à leur téléphone par un second pilote ; `perturber` peut agir à chaque étape. Le film et
 * l’entraînement sont sautés, sauf avec `entrainement: true`.
 */
export function jouerParcours(
  m: ModuleMiniJeu,
  n: number,
  options: { graine?: number; humains?: number; botsActifs?: boolean; humainsJouent?: boolean; entrainement?: boolean; avantJeu?: (banc: Banc) => void; milieu?: (banc: Banc) => void; sousPhaseCible?: "intro" | "jeu" | "resultats"; action?: (banc: Banc) => void } = {},
): Parcours {
  const graine = options.graine ?? 99;
  const { banc, fin } = bancMiniJeu(m.declaration.id, n, { graine, humains: options.humains, botsActifs: options.botsActifs, entrainement: options.entrainement });
  const refus: ErreurJeu[] = [];
  try {
    const humains = banc.partie.s.joueurs.filter((j) => !j.estBot);
    if (options.sousPhaseCible && options.action) {
      avancerJusquaSousPhase(banc, options.sousPhaseCible);
      options.action(banc);
    }
    avancerJusquaSousPhase(banc, "jeu");
    options.avantJeu?.(banc);
    const p = banc.partie;
    if (options.humainsJouent !== false) {
      const ids = humains.map((j) => j.id);
      const en = p.miniJeuEnCours;
      const pilote = new PiloteBots({
        bot: m.bot,
        graine: graine + 1,
        joueurs: () => p.s.joueurs.map(versJoueurMiniJeu),
        vue: (id) => en?.dernieresVues.get(id),
        reponse: () => en?.instance.bonneReponse?.(),
        maintenant: () => banc.horloge.maintenant(),
        finJeuA: () => (p.miniJeuEnCours === en ? (chronoMiniJeu(p)?.finJeuA ?? null) : null),
        apres: (ms, rappel) => banc.horloge.apres(ms, rappel),
        envoyer: (id, message) => {
          if (p.s.phase !== "mini_jeu") return;
          try {
            p.envoyerMiniJeu(id, message);
          } catch (e) {
            if (!(e instanceof ErreurJeu)) throw e;
            refus.push(e);
          }
        },
        panne: (_id, e) => {
          throw e;
        },
      });
      const dOrigine = p.ecouteur.vueMiniJeu;
      p.ecouteur.vueMiniJeu = (cible, id, vue) => {
        dOrigine?.(cible, id, vue);
        if ("joueurId" in cible && ids.includes(cible.joueurId) && p.s.sousPhase === "jeu") pilote.regarder(cible.joueurId);
      };
      for (const id of ids) pilote.regarder(id);
    }
    if (options.milieu) {
      // « Au milieu » : une question est ouverte et au moins un message a pu partir.
      banc.horloge.avancer(Math.min(12_000, m.declaration.dureeJeuSecondes * 400));
      options.milieu(banc);
    }
    avancerJusqua(banc, () => banc.partie.s.phase !== "mini_jeu", (DUREE_TOTALE_MAX_S + 60) * 1000, 50);
    const mj = banc.partie.s.miniJeu;
    return { banc, classement: mj?.classement ?? null, annule: mj?.annule ?? false, vues: banc.rec.vues.filter((v) => v.miniJeuId === m.declaration.id), refus };
  } finally {
    fin();
  }
}

/** Texte d’une vue : toutes les chaînes qui ressemblent à une phrase. */
function chaines(valeur: unknown, sortie: string[] = []): string[] {
  if (typeof valeur === "string") sortie.push(valeur);
  else if (Array.isArray(valeur)) for (const v of valeur) chaines(v, sortie);
  else if (valeur && typeof valeur === "object") for (const v of Object.values(valeur)) chaines(v, sortie);
  return sortie;
}

/** Problèmes de typographie française d’un texte visible (espace insécable avant : ; ! ?, apostrophe ’). */
export function problemesTypographie(texte: string): string[] {
  const p: string[] = [];
  if (/ [:;!?]/.test(texte)) p.push("espace normale avant : ; ! ou ? (utiliser U+00A0)");
  if (/[\p{L}\p{N}’)»…][:;!?](\s|$)/u.test(texte)) p.push("pas d’espace insécable avant : ; ! ou ?");
  if (/\p{L}'\p{L}/u.test(texte)) p.push("apostrophe droite (utiliser ’)");
  return p;
}

function sansCommentaires(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1");
}

const MESSAGES_HOSTILES: unknown[] = [
  null,
  undefined,
  [],
  [[[[]]]],
  0,
  -0,
  42,
  1e308,
  -1e308,
  Number.MAX_SAFE_INTEGER,
  true,
  "",
  "x",
  "y".repeat(1_000_000),
  {},
  { valeur: null },
  { valeur: "1" },
  { valeur: 1e308 },
  { valeur: -1e308 },
  { valeur: Number.MAX_SAFE_INTEGER },
  { valeur: "z".repeat(1_000_000) },
  { constructor: { prototype: { pollue: true } } },
  JSON.parse('{"__proto__":{"pollue":true}}'),
  JSON.parse('{"__proto__":{"pollue":true},"valeur":5}'),
  { a: { b: { c: { d: { e: { f: { g: { h: { i: { j: { k: { l: { m: { n: { o: { p: { q: {} } } } } } } } } } } } } } } } } },
  Array.from({ length: 10_000 }, (_, i) => i),
];

export function verifierConformiteMiniJeu(m: ModuleMiniJeu): void {
  const decl = m.declaration;
  describe(`conformité du mini-jeu « ${decl.id} »`, () => {
    let erreurs: MockInstance<typeof console.error>;
    beforeEach(() => {
      erreurs = vi.spyOn(console, "error").mockImplementation(() => undefined);
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
    });
    afterEach(() => {
      registre.set(decl.id, m);
      vi.restoreAllMocks();
    });

    const plages: number[] = [];
    for (let n = decl.joueursMin; n <= decl.joueursMax; n++) plages.push(n);

    it("a une déclaration valide, déclarée dans le registre", () => {
      expect(verifierModule(m)).toEqual([]);
      expect(REGISTRE_MINI_JEUX.get(decl.id)).toBe(m);
    });

    it("écrit ses textes de déclaration en typographie française", () => {
      for (const t of [decl.nom, decl.regleEnUnePhrase, decl.rappelEnUnePhrase, decl.regleDepartage]) {
        expect(problemesTypographie(t.fr), t.fr).toEqual([]);
      }
    });

    it("n’utilise ni Math.random ni Date.now (ni d’autre source de temps ou de hasard) dans son fichier", () => {
      // Convention : `<id>.ts` ; les exemples de la documentation vivent dans `exemples/<id sans « exemple- »>.ts`.
      const candidats = [join(DOSSIER_JEUX, `${decl.id}.ts`), join(DOSSIER_JEUX, "exemples", `${decl.id.replace(/^exemple-/, "")}.ts`)];
      const fichier = candidats.find((c) => existsSync(c)) ?? (candidats[0] as string);
      expect(existsSync(fichier), `fichier ${decl.id}.ts attendu dans src/mini-jeux/ (une ligne par jeu)`).toBe(true);
      const source = sansCommentaires(readFileSync(fichier, "utf8"));
      for (const interdit of [/\bMath\.random\b/, /\bDate\.now\b/, /\bnew Date\b/, /\bperformance\.now\b/, /\bcrypto\.random/, /\bsetTimeout\b/, /\bsetInterval\b/]) {
        expect(source, `${interdit} interdit : utiliser ctx.alea et ctx.horloge`).not.toMatch(interdit);
      }
    });

    for (const n of plages) {
      it(`parcours complet par le moteur à ${n} joueurs : classement complet sans ex æquo, vues valides`, () => {
        const r = jouerParcours(m, n);
        expect(r.annule, "le tour ne doit pas être annulé").toBe(false);
        expect(r.classement).toHaveLength(n);
        expect(new Set(r.classement).size).toBe(n);
        expect(r.refus.filter((e) => e.code === "message_invalide"), "les messages des bots doivent passer le schéma").toEqual([]);
        expect(erreurs.mock.calls, "aucune erreur journalisée").toEqual([]);
        expect(r.vues.length).toBeGreaterThan(0);
        for (const v of r.vues) {
          const json = JSON.stringify(v.vue);
          expect(json, "vue sérialisable").toBeTypeOf("string");
          expect(Buffer.byteLength(json, "utf8")).toBeLessThanOrEqual(VUE_MAX_OCTETS);
          for (const t of chaines(v.vue).filter((c) => c.includes(" "))) expect(problemesTypographie(t), t).toEqual([]);
        }
      });
    }

    it("va au bout avec des bots seuls (un humain muet), sans blocage", () => {
      const n = Math.min(decl.joueursMax, Math.max(decl.joueursMin, 4));
      const r = jouerParcours(m, n, { humains: 1, botsActifs: true, humainsJouent: false });
      expect(r.annule).toBe(false);
      expect(new Set(r.classement).size).toBe(n);
      expect(erreurs.mock.calls).toEqual([]);
    });

    it("première fois dans la partie : le film, un entraînement jeté, puis le vrai jeu avec une instance neuve", () => {
      const vus: boolean[] = [];
      const suivi: ModuleMiniJeu = {
        ...m,
        creer(ctx) {
          vus.push(ctx.entrainement);
          return m.creer(ctx);
        },
      };
      registre.set(decl.id, suivi);
      const r = jouerParcours(suivi, decl.joueursMin, { entrainement: true });
      expect(vus).toEqual([true, false]);
      expect(r.annule).toBe(false);
      expect(new Set(r.classement).size).toBe(decl.joueursMin);
      expect(erreurs.mock.calls).toEqual([]);
    });

    describe("déconnexion et retour de chaque joueur à chaque sous-phase", () => {
      const n = decl.joueursMin;
      for (const quand of ["intro", "jeu", "milieu", "resultats"] as const) {
        for (let i = 1; i <= n; i++) {
          it(`joueur ${i} : parti puis revenu en ${quand}`, () => {
            const id = `j${i}`;
            const action = (banc: Banc) => {
              banc.partie.deconnecter(id);
              banc.horloge.avancer(500);
              banc.partie.rejoindre(`appareil-${i}`);
            };
            const r = quand === "milieu"
              ? jouerParcours(m, n, { milieu: action })
              : jouerParcours(m, n, quand === "jeu" ? { avantJeu: action } : { sousPhaseCible: quand, action });
            expect(r.banc.partie.s.phase).not.toBe("mini_jeu");
            expect(r.annule, "un joueur qui revient ne doit pas annuler le tour").toBe(false);
            expect(new Set(r.classement).size).toBe(n);
            expect(erreurs.mock.calls).toEqual([]);
          });
        }
        it(`un joueur parti pour de bon en ${quand} ne bloque pas la partie`, () => {
          const action = (banc: Banc) => banc.partie.deconnecter(`j${n}`);
          const r = quand === "milieu"
            ? jouerParcours(m, n, { milieu: action })
            : jouerParcours(m, n, quand === "jeu" ? { avantJeu: action } : { sousPhaseCible: quand, action });
          expect(r.banc.partie.s.phase).not.toBe("mini_jeu");
          if (!r.annule) expect(new Set(r.classement).size).toBe(n);
          expect(erreurs.mock.calls).toEqual([]);
        });
      }
    });

    describe("messages hostiles", () => {
      it("passés par le moteur : refus propres (ErreurJeu), jamais d’exception ni de blocage, rien de pollué", () => {
        const r = jouerParcours(m, decl.joueursMin, {
          humainsJouent: false,
          avantJeu: (banc) => {
            for (const hostile of MESSAGES_HOSTILES) {
              for (const id of ["j1", "j2"]) {
                banc.horloge.avancer(150);
                try {
                  banc.partie.envoyerMiniJeu(id, hostile);
                } catch (e) {
                  expect(e, `message ${String(JSON.stringify(hostile))?.slice(0, 40)}`).toBeInstanceOf(ErreurJeu);
                }
              }
            }
          },
        });
        expect(r.banc.partie.s.phase).not.toBe("mini_jeu");
        expect(({} as Record<string, unknown>)["pollue"]).toBeUndefined();
        expect(Object.keys(Object.prototype)).toEqual([]);
        expect(erreurs.mock.calls.filter((c: unknown[]) => String(c[0]).includes("erreur dans recevoir"))).toEqual([]);
      });

      it("passés directement à l’instance : jamais d’exception (le jeu se défend lui-même)", () => {
        const { inst, ctx } = instanceTest(m, decl.joueursMin);
        inst.demarrerIntro();
        ctx.horloge.maintenant();
        inst.demarrerJeu();
        for (const hostile of MESSAGES_HOSTILES) {
          for (const j of ["j1", "inconnu", "__proto__"]) {
            expect(() => inst.recevoir(j, hostile)).not.toThrow();
          }
        }
        expect(() => inst.joueurDeconnecte("inconnu")).not.toThrow();
        expect(() => inst.joueurReconnecte("inconnu")).not.toThrow();
        const resultat = inst.terminer();
        expect(new Set(resultat.classement).size).toBe(decl.joueursMin);
        inst.demarrerResultats();
        inst.detruire();
        expect(Object.keys(Object.prototype)).toEqual([]);
      });

      it("un message de 2 Ko est le maximum accepté par le cœur", () => {
        expect(MESSAGE_MAX_OCTETS).toBe(2048);
      });
    });

    it("survit à une exception injectée dans un minuteur : le tour est annulé, le serveur continue", () => {
      const casse: ModuleMiniJeu = {
        ...m,
        creer(ctx) {
          const inst = m.creer(ctx);
          const demarrerJeu = inst.demarrerJeu.bind(inst);
          inst.demarrerJeu = () => {
            demarrerJeu();
            ctx.horloge.apres(200, () => {
              throw new Error("exception injectée par le banc");
            });
          };
          return inst;
        },
      };
      registre.set(decl.id, casse);
      const r = jouerParcours(casse, decl.joueursMin, { humainsJouent: false });
      expect(r.annule).toBe(true);
      expect(r.banc.partie.s.phase).not.toBe("mini_jeu");
      expect(erreurs).toHaveBeenCalled();
    });

    it("rejoue à l’identique avec la même graine : mêmes vues, même classement", () => {
      const a = jouerParcours(m, decl.joueursMin, { graine: 4242 });
      const b = jouerParcours(m, decl.joueursMin, { graine: 4242 });
      expect(JSON.stringify(b.vues)).toBe(JSON.stringify(a.vues));
      expect(b.classement).toEqual(a.classement);
    });

    for (const verification of verificationsSupplementaires) verification(m);
  });
}
