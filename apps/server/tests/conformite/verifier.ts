// Point d’entrée unique de la vérification d’un mini-jeu : `verifierMiniJeu(module, essais)`, appelé par
// `tests/mini-jeu-<id>.test.ts`. Chaque test porte entre crochets l’identifiant d’un critère de
// scripts/mini-jeu/criteres.json : la commande « npm run verifier-mini-jeu » en tire son bilan.
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import type { ModuleMiniJeu } from "../../src/mini-jeux/contrat.js";
import { ENTRAINEMENT_MAX_MS, verifierModule } from "../../src/mini-jeux/verification.js";
import { problemesTypographie, verifierConformiteMiniJeu } from "./banc.js";
import { brancherDesignWeb } from "./design-web.js";
import { ARRIVE_EN_RETARD, chargerEcrans, dossierEcrans, rendreHtml, texteDe, type Ecrans } from "./ecrans.js";
import { CASSES, EXIGENCES, FAMILLES, jouerEssai, releverUsages, voitLaCasse, type EssaisFamille, type EssaisMiniJeu, type Usages } from "./essais.js";
import { BORNES, jouerParfait, mesurerBots, mesurerDebit, mesurerDuree, mesurerEntrainement, mesurerFuites, mesurerLecteur, mesurerRepetition, mesurerRythme, mesurerTempsDeJouer, type MesureBots } from "./mesures.js";
import { PartieEssai } from "./partie-essai.js";
import { RACINE } from "./criteres.js";

const { sansChrono } = (await import(join(RACINE, "scripts/mini-jeu/fiche.mjs"))) as { sansChrono(racine: string, id: string): string | null };

export type { EssaisMiniJeu, TableEssai } from "./essais.js";
export { PartieEssai } from "./partie-essai.js";

/** Limites de texte mesurées à l’écran (voir docs/mini-jeux/normes.md). */
export const REGLE_MAX = 110;
export const RAPPEL_MAX = 80;

/** Une seule phrase : un point final au plus, pas de phrase qui recommence au milieu. */
export function problemesPhrase(texte: string, max: number): string[] {
  const p: string[] = [];
  if (/[.!?…]\s+\p{Lu}/u.test(texte)) p.push("plusieurs phrases : une seule suffit");
  if ([...texte].length > max) p.push(`${[...texte].length} caractères, ${max} au plus`);
  if (/TODO/.test(texte)) p.push("texte du squelette, à remplacer");
  return p;
}

/** Un compte à rebours visible, ou un `Minuteur discret` qui attend les dix dernières secondes pour se montrer. */
const CHRONO = /role="(timer|progressbar)"|bp-minuteur(-chiffre)?--cache/g;

/** Un compte à rebours au plus par écran de la télé, et au moins un dans la partie, sauf raison écrite dans la fiche. */
export function problemesChrono(ecrans: { etape: string; html: string }[], raisonSans: string | null): string[] {
  const comptes = ecrans.map(({ etape, html }) => ({ etape, chronos: (html.match(CHRONO) ?? []).length }));
  const trop = comptes.filter((c) => c.chronos > 1).map((c) => `${c.etape} : ${c.chronos} chronos à l’écran`);
  const montre = comptes.find((c) => c.chronos > 0);
  if (!montre && raisonSans === null) return ["aucun chrono sur la télé pendant le jeu : utiliser le composant Minuteur, ou écrire la raison dans la fiche (« Sans chrono : … »)"];
  if (montre && raisonSans !== null) return [...trop, `${montre.etape} : un chrono à l’écran, alors que la fiche dit que le jeu n’en montre aucun`];
  return trop;
}

const pct = (x: number): string => `${Math.round(x * 100)}\u00A0%`;

let designBranche = false;

export function verifierMiniJeu<Vue, Reponse>(m: ModuleMiniJeu, essaisTypes: EssaisMiniJeu<Vue, Reponse>): void {
  const essais = essaisTypes as unknown as EssaisMiniJeu<never, never>;
  const decl = m.declaration;

  if (!designBranche) {
    designBranche = true;
    brancherDesignWeb();
  }
  verifierConformiteMiniJeu(m);

  describe(`qualité du mini-jeu « ${decl.id} »`, () => {
    it("[module-complet] le module est accepté à l’enregistrement : déclaration, bot, forme des messages", () => {
      expect(verifierModule(m)).toEqual([]);
    });

    it("[regle-une-phrase] la règle et son rappel tiennent chacun en une phrase courte", () => {
      expect(problemesPhrase(decl.regleEnUnePhrase.fr, REGLE_MAX), `regleEnUnePhrase : ${decl.regleEnUnePhrase.fr}`).toEqual([]);
      expect(problemesPhrase(decl.rappelEnUnePhrase.fr, RAPPEL_MAX), `rappelEnUnePhrase : ${decl.rappelEnUnePhrase.fr}`).toEqual([]);
    });

    describe("bots", () => {
      let b: MesureBots;
      beforeAll(() => {
        b = mesurerBots(m, essais);
      });

      it("[bots-gestes] un bot met au moins 1 s à répondre, n’envoie que des messages acceptés, et ne répond pas en chœur", () => {
        expect(b.refus, "messages de bots refusés par le jeu").toEqual([]);
        expect(b.premierGesteMs, "délai le plus court entre une question et le premier message d’un bot (ms)").toBeGreaterThanOrEqual(BORNES.premierGesteMs);
        expect(b.participation, `part des bots qui jouent au moins une fois par partie : ${pct(b.participation)}`).toBeGreaterThanOrEqual(BORNES.participation);
        expect(b.enChoeur, `bots qui répondent dans les mêmes ${BORNES.enChoeurMs} ms : ${pct(b.enChoeur)}`).toBeLessThanOrEqual(BORNES.enChoeur);
      });

      it("[bots-gestes] sans connaître la réponse (simulateur, qui joue par le réseau), un bot envoie encore des messages acceptés", () => {
        const aveugle: ModuleMiniJeu = { ...m, creer: (ctx) => Object.assign(m.creer(ctx), { bonneReponse: undefined }) };
        const p = new PartieEssai(aveugle, decl.joueursMax, { humains: 0, graine: 5 });
        p.finir();
        expect(p.messages.length, "aucun message").toBeGreaterThan(0);
        expect(p.messages.filter((x) => x.refus !== null)).toEqual([]);
      });

      it("[bots-credibles] un bot n’est ni imbattable ni inutile", () => {
        if (!essais.sansBonneReponse) expect(b.parfaitGagne, `un joueur parfait gagne ${pct(b.parfaitGagne)} des parties : sous ${pct(BORNES.parfaitGagne)}, les bots connaissent la réponse`).toBeGreaterThanOrEqual(BORNES.parfaitGagne);
        expect(b.muetDernier, `un joueur muet finit dernier ${pct(b.muetDernier)} des fois : sous ${pct(BORNES.muetDernier)}, les bots ne marquent pas`).toBeGreaterThanOrEqual(BORNES.muetDernier);
        expect(b.botDevant, `un bot passe devant un joueur moyen ${pct(b.botDevant)} des fois`).toBeGreaterThanOrEqual(BORNES.botDevant[0]);
        expect(b.botDevant, `un bot passe devant un joueur moyen ${pct(b.botDevant)} des fois`).toBeLessThanOrEqual(BORNES.botDevant[1]);
      });

      if (essais.sansBonneReponse) {
        const { raison } = essais.sansBonneReponse;
        it(`[bots-credibles] sans bonne réponse, lire la table paie (exception déclarée : ${raison})`, () => {
          expect(raison.length, "sansBonneReponse : écrire une vraie raison").toBeGreaterThan(20);
          const l = mesurerLecteur(m, essais);
          expect(l.parts, `qui lit la table gagne ${l.parts.toFixed(2)} fois sa part`).toBeGreaterThanOrEqual(BORNES.lecteurParts);
          expect(l.duels, `qui lit la table passe devant un joueur au hasard ${pct(l.duels)} des fois`).toBeGreaterThanOrEqual(BORNES.lecteurDuel);
        });
      }

      it("[bots-credibles] aucune place n’est avantagée entre bots", () => {
        for (const [place, part] of Object.entries(b.partsDesPlaces)) {
          expect(part, `${place} gagne ${part.toFixed(2)} fois sa part`).toBeGreaterThanOrEqual(BORNES.partDesPlaces[0]);
          expect(part, `${place} gagne ${part.toFixed(2)} fois sa part`).toBeLessThanOrEqual(BORNES.partDesPlaces[1]);
        }
      });
    });

    describe("déroulement", () => {
      it("[retour-immediat] chaque message accepté change aussitôt l’écran du joueur", () => {
        const r = mesurerRythme(m, essais);
        expect(r.gestes, "aucun message accepté : le joueur parfait n’a rien pu envoyer").toBeGreaterThan(0);
        expect(r.sansRetour, `messages acceptés sans nouvelle vue pour leur auteur, sur ${r.gestes}`).toBe(0);
      });

      it("[rythme] personne n’attend plus de 15 s sans rien pouvoir faire", () => {
        const r = mesurerRythme(m, essais);
        expect(r.attenteMs, "plus longue attente d’un joueur qui répond dès qu’il le peut (ms)").toBeLessThanOrEqual(BORNES.tempsMortMs);
      });

      it("[manches] le jeu s’arrête de lui-même à sa dernière manche, bien avant le garde-fou", () => {
        for (const d of mesurerDuree(m, essais)) {
          for (const [table, ms] of [["qui répondent aussitôt", d.aussitotMs[1]], ["muets", d.muetsMs[1]]] as const) {
            expect(ms, `${d.n} joueurs ${table} : le jeu est coupé à ${decl.dureeJeuSecondes} s (dureeJeuSecondes) avant sa dernière manche`).toBeLessThan(decl.dureeJeuSecondes * 1000);
          }
        }
      });

      it("[temps-de-jouer] une action laissée au joueur dure au moins 60 s", () => {
        if (essais.delaisCourts !== undefined) {
          expect(essais.delaisCourts.length, "delaisCourts : écrire une vraie raison").toBeGreaterThan(20);
          return;
        }
        const t = mesurerTempsDeJouer(m);
        expect(t.ms, `question ouverte ${(t.ms / 1000).toFixed(1)} s seulement : ${t.ou}`).toBeGreaterThanOrEqual(BORNES.actionMs);
      });

      it("[entrainement] l’entraînement se termine seul, en 90 s au plus, sans rien lever", () => {
        for (const e of mesurerEntrainement(m, essais)) {
          expect(e.ms, `${e.table} : l’entraînement ne finit pas seul, le moteur l’arrête à ${ENTRAINEMENT_MAX_MS / 1000} s`).toBeLessThan(ENTRAINEMENT_MAX_MS);
        }
      });

      it("[contenu-renouvele] deux parties ne commencent presque jamais par la même question", () => {
        const memes = mesurerRepetition(m);
        expect(memes, `deux parties au hasard posent la même première question ${(memes * 100).toFixed(1)}\u00A0% du temps`).toBeLessThanOrEqual(BORNES.memeQuestion);
      });

      it("[vues-legeres] un appareil ne reçoit pas plus de 10 vues par seconde, à nombre maximal de joueurs", () => {
        expect(mesurerDebit(m)).toBeLessThanOrEqual(BORNES.vuesParSeconde);
      });

      it("[son-coupe] le jeu se joue sans le son de la télé, ou déclare qu’il en a besoin", () => {
        if (decl.besoins.includes("audioTele")) return; // jamais tiré quand le son est coupé (selectionnerMiniJeu)
        const p = new PartieEssai(m, decl.joueursMin, { sonTele: false });
        expect(jouerParfait(p, essais, p.joueurs).length).toBeGreaterThan(0);
        expect(new Set(p.finir()).size).toBe(decl.joueursMin);
      });

      it("[sans-fuite] ni la bonne réponse, ni le choix d’un joueur ne se voient avant la fin de la question", async () => {
        const ecrans = await chargerEcrans(decl.id);
        const f = await mesurerFuites(m, essais, async (p) => (ecrans ? texteDe(rendreHtml(ecrans, "tele", p.vue("tele"), p)) : ""));
        expect(f.reponse, f.exemples.join(" ; ")).toBeLessThan(0.5);
        expect(f.auCourant, "saitLaReponse : téléphones qui connaissent la réponse au même instant").toBeLessThanOrEqual(BORNES.auCourant);
        if (essais.choixPublics) expect(essais.choixPublics.length, "choixPublics : écrire une vraie raison").toBeGreaterThan(20);
        else expect(f.choix, f.exemples.join(" ; ")).toBeLessThan(0.5);
      });
    });

    verifierEcrans(m, essais);
    verifierEssais(m, essais);
  });
}

/** Tous les écrans traversés par une partie de bots, au minimum et au maximum de joueurs. */
function verifierEcrans(m: ModuleMiniJeu, essais: EssaisMiniJeu<never, never>): void {
  const decl = m.declaration;
  if (!dossierEcrans(decl.id)) {
    it("[ecrans-justes] jeu sans écran React : la raison est écrite", () => {
      const rendu = essais.rendu as { sansEcranReact?: string };
      expect(rendu.sansEcranReact?.length ?? 0, "écrire rendu: { sansEcranReact: \"…\" }, ou créer apps/web/src/mini-jeux/<id>/index.tsx").toBeGreaterThan(20);
    });
    return;
  }

  describe("écrans", () => {
    interface Rendu {
      cible: string;
      etape: string;
      sousPhase: string;
      html: string;
      texte: string;
    }
    let ecrans: Ecrans;
    const rendus: Rendu[] = [];

    beforeAll(async () => {
      ecrans = (await chargerEcrans(decl.id)) as Ecrans;
      for (const n of new Set([decl.joueursMin, decl.joueursMax])) {
        const p = new PartieEssai(m, n, { humains: 1, intro: true });
        const vus = new Set<string>();
        const relever = (): void => {
          for (const cible of ["tele", "j1", `j${n}`]) {
            const vue = p.vue(cible) as Record<string, unknown> | null;
            const etape = `${p.etat.sousPhase}/${String(vue?.["etape"])}/${String(vue?.["mode"] ?? "")}`;
            const cle = `${cible}/${etape}/${Math.floor(p.temps / 5000) % 3}`;
            if (!vue || vus.has(cle)) continue;
            vus.add(cle);
            const html = rendreHtml(ecrans, cible, vue, p);
            rendus.push({ cible, etape, sousPhase: p.etat.sousPhase, html, texte: texteDe(html) });
          }
        };
        p.jusqua(() => {
          relever();
          return p.etat.sousPhase === "resultats";
        }, "les résultats");
        relever();
      }
    });

    it("[ecrans-justes] aucun écran n’affiche « undefined », « NaN », « null » ou un objet, et la typographie est juste", () => {
      expect(rendus.length).toBeGreaterThan(0);
      for (const r of rendus) {
        expect(r.texte, `${r.cible}, ${r.etape}`).not.toMatch(/\bundefined\b|\bNaN\b|\bnull\b|\[object Object\]|Infinity/);
        for (const ligne of r.texte.split("\n")) expect(problemesTypographie(ligne), `${r.cible}, ${r.etape} : « ${ligne} »`).toEqual([]);
      }
    });

    it("[ecrans-justes] aucun écran de jeu ni de résultats n’est vide", () => {
      for (const r of rendus) if (r.sousPhase !== "intro") expect(r.texte.trim().length, `${r.cible}, ${r.etape}`).toBeGreaterThan(0);
    });

    it("[un-seul-chrono] pendant une question, la télé montre un compte à rebours, et un seul (aucun si la fiche dit pourquoi)", () => {
      const ecransDeJeu = rendus.filter((x) => x.cible === "tele" && x.sousPhase === "jeu");
      expect(problemesChrono(ecransDeJeu, sansChrono(RACINE, decl.id))).toEqual([]);
    });

    it("[fin-expliquee] personne ne joue : l’écran final ne couronne personne, et dit comment les rangs sont donnés", () => {
      const f = finDePartie(m, essais, ecrans, () => false);
      if (f.scores.some((s) => s !== 0)) return; // ne rien faire rapporte des points dans ce jeu
      expect(f.html, "un joueur est mis en avant alors que personne n’a marqué : passer `issue` à Classement").not.toMatch(/bp-classement__ligne--premier|data-gagnant/);
      expect(f.texte, "l’écran final doit le dire : « Personne n’a… » (voir issueDuClassement)").toMatch(/personne|aucun/i);
    });

    it("[fin-expliquee] à égalité, et seulement à égalité, l’écran final montre la règle de départage de la déclaration", () => {
      // Tout le monde répond juste en même temps ; puis un seul joue. Deux joueurs à zéro ne font pas une égalité à expliquer.
      for (const joue of [() => true, (id: string) => id === "j1"]) {
        const f = finDePartie(m, essais, ecrans, joue);
        const marques = f.scores.filter((s) => s > 0);
        if (new Set(marques).size < marques.length) expect(f.texte).toContain(decl.regleDepartage.fr);
        else if (new Set(f.scores).size === f.scores.length) expect(f.texte, "la règle de départage s’affiche sans égalité").not.toContain(decl.regleDepartage.fr);
      }
    });

    it("[arrivee-tardive] un joueur arrivé pendant le mini-jeu n’est jamais attendu à l’écran", () => {
      for (const r of rendus.filter((x) => x.cible === "tele")) {
        expect(r.texte, `${r.etape} : la télé liste etat.joueurs au lieu des joueurs de la vue`).not.toContain(ARRIVE_EN_RETARD.pseudo);
      }
    });
  });
}

/** Joue une partie de téléphones (parfaits ou muets) et rend l’écran final de la télé, avec les scores donnés à `ctx.classer`. */
function finDePartie(m: ModuleMiniJeu, essais: EssaisMiniJeu<never, never>, ecrans: Ecrans, joue: (id: string) => boolean): { html: string; texte: string; scores: number[] } {
  let scores: number[] = [];
  const temoin: ModuleMiniJeu = {
    ...m,
    creer: (ctx) =>
      m.creer({
        ...ctx,
        classer: (s, d) => {
          scores = [...s.values()];
          return ctx.classer(s, d);
        },
      }),
  };
  const n = Math.max(3, m.declaration.joueursMin);
  const p = new PartieEssai(temoin, n);
  jouerParfait(p, essais, p.joueurs.filter(joue));
  p.finir();
  const html = rendreHtml(ecrans, "tele", p.vue("tele"), p);
  return { html, texte: texteDe(html), scores };
}

function verifierEssais(m: ModuleMiniJeu, essais: EssaisMiniJeu<never, never>): void {
  describe("essais de l’auteur", () => {
    let usages: Usages;
    beforeAll(() => {
      usages = releverUsages(m);
    });
    const pertinente = (nom: string): boolean => {
      const si = CASSES[nom]!.si;
      return si === undefined || usages[si];
    };

    for (const famille of FAMILLES) {
      const { titre, minimum, pourquoi, casses } = EXIGENCES[famille];
      const contenu = essais[famille];
      if (famille === "rendu" && contenu && "sansEcranReact" in contenu) continue;
      const liste = Object.entries((contenu ?? {}) as EssaisFamille);

      describe(`famille « ${famille} » : ${titre}`, () => {
        for (const [nom, essai] of liste) {
          it(`[essais-${famille}] ${nom}`, async () => {
            await jouerEssai(essai, m);
            // Un essai utile échoue quand on casse le jeu : d’abord les casses de sa famille, puis les autres.
            const ordre = [...casses, ...Object.keys(CASSES).filter((c) => !casses.includes(c))].filter(pertinente);
            let vue: string | null = null;
            for (const c of ordre) {
              if (await voitLaCasse(essai, m, c)) {
                vue = c;
                break;
              }
            }
            expect(vue, "essai sans effet : il réussit même quand le jeu est cassé de toutes les façons connues").not.toBeNull();
          });
        }

        it(`[essais-${famille}] au moins ${minimum} essai${minimum > 1 ? "s" : ""} : ${pourquoi}`, () => {
          expect(liste.length, `famille « ${famille} » : ${liste.length} essai(s), ${minimum} au moins`).toBeGreaterThanOrEqual(minimum);
        });

        if (famille === "departage") {
          it("[essais-departage] le classement passe par ctx.classer(scores, departage)", () => {
            expect(usages.classer, "terminer() doit rendre ctx.classer(scores, departage) : sinon le départage n’est pas vérifiable").toBe(true);
          });
        }

        for (const c of casses) {
          it(`[essais-${famille}] un essai s’en aperçoit si ${CASSES[c]!.dit}`, async () => {
            if (!pertinente(c)) return;
            let vu = false;
            for (const [, essai] of liste) {
              if (await voitLaCasse(essai, m, c)) {
                vu = true;
                break;
              }
            }
            expect(vu, `aucun essai de la famille « ${famille} » n’échoue quand ${CASSES[c]!.dit}`).toBe(true);
          });
        }
      });
    }
  });
}
