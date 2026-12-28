// Chaque jeu du registre a ses essais complets (`verifierMiniJeu`, dans tests/mini-jeu-<id>.test.ts) et sa fiche de
// qualité. Le banc lui-même tourne dans ce fichier de test : ici, on refuse un jeu qui l’aurait contourné.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { compteJuste } from "../src/mini-jeux/compte-juste.js";
import type { ModuleMiniJeu } from "../src/mini-jeux/contrat.js";
import { REGISTRE_MINI_JEUX } from "../src/mini-jeux/index.js";
import { S } from "../src/mini-jeux/schema.js";
import { CRITERES, RACINE } from "./conformite/criteres.js";
import type { EssaisMiniJeu } from "./conformite/essais.js";
import { BORNES, mesurerFuites } from "./conformite/mesures.js";
import { problemesChrono } from "./conformite/verifier.js";

const TESTS = dirname(fileURLToPath(import.meta.url));
const { raisonSansChrono, sansChrono } = (await import(join(RACINE, "scripts/mini-jeu/fiche.mjs"))) as {
  raisonSansChrono(texte: string): string | null;
  sansChrono(racine: string, id: string): string | null;
};
const { normesAJour } = (await import(join(RACINE, "scripts/mini-jeu/normes.mjs"))) as { normesAJour(): string };

describe.each([...REGISTRE_MINI_JEUX.keys()])("mini-jeu %s", (id) => {
  const fichier = `tests/mini-jeu-${id}.test.ts`;
  const source = existsSync(join(TESTS, "..", fichier)) ? readFileSync(join(TESTS, "..", fichier), "utf8") : "";

  it("a ses essais, passés par verifierMiniJeu", () => {
    expect(source, `${fichier} doit appeler verifierMiniJeu (docs/mini-jeux/normes.md, « Écrire les essais »)`).toMatch(/^verifierMiniJeu(<.*>)?\(/m);
  });

  it("n’ignore aucun essai", () => {
    expect(source.match(/\.(skip|only|todo|skipIf|runIf)\b/g) ?? []).toEqual([]);
  });

  it("a sa fiche de qualité, avec une ligne par critère à juger", () => {
    const fiche = join(RACINE, "docs/mini-jeux/fiches", `${id}.md`);
    expect(existsSync(fiche), `créer docs/mini-jeux/fiches/${id}.md sur le modèle des autres`).toBe(true);
    const texte = readFileSync(fiche, "utf8");
    expect(CRITERES.filter((c) => c.par === "œil" && !texte.includes(`\`${c.id}\``)).map((c) => c.id)).toEqual([]);
  });
});

describe("normes des mini-jeux", () => {
  it("chaque critère a un identifiant unique, une règle, une vérification et une correction", () => {
    expect(new Set(CRITERES.map((c) => c.id)).size).toBe(CRITERES.length);
    for (const c of CRITERES) for (const champ of [c.titre, c.regle, c.comment, c.corriger]) expect(champ.length, c.id).toBeGreaterThan(5);
  });

  it("les bornes annoncées sont celles que les mesures appliquent", () => {
    const regle = (id: string) => CRITERES.find((c) => c.id === id)!.regle.replaceAll("\u00a0", " ");
    const pc = (x: number) => `${Math.round(x * 100)} %`;
    for (const x of [`${BORNES.premierGesteMs / 1000} s`, pc(BORNES.participation), pc(BORNES.enChoeur), `${BORNES.enChoeurMs} ms`]) expect(regle("bots-gestes")).toContain(x);
    for (const x of [pc(BORNES.parfaitGagne), pc(BORNES.muetDernier), pc(BORNES.botDevant[0]), pc(BORNES.botDevant[1])]) expect(regle("bots-credibles")).toContain(x);
    expect(BORNES.partDesPlaces, "« moins de la moitié ni plus du double »").toEqual([0.5, 2]);
    expect(regle("rythme")).toContain(`${BORNES.tempsMortMs / 1000} s`);
    expect(regle("contenu-renouvele")).toContain(pc(BORNES.memeQuestion));
    expect(regle("vues-legeres")).toContain(`${BORNES.vuesParSeconde} vues`);
  });

  it("un compte à rebours au plus à la télé ; aucun seulement si la fiche dit pourquoi", () => {
    const ecran = (etape: string, chronos: number) => ({ etape, html: `<b>7</b>${'<i role="timer"></i>'.repeat(chronos)}` });
    const raison = raisonSansChrono("# Fiche\n\nSans chrono\u00a0: l’heure de l’explosion est secrète.\n");
    expect(raison).toBe("l’heure de l’explosion est secrète.");
    for (const fiche of ["", "Sans chrono\u00a0:", "Sans chrono\u00a0: oui", "Il est sans chrono\u00a0: la raison n’est pas au début de sa ligne."]) expect(raisonSansChrono(fiche)).toBeNull();
    // Sans raison écrite : exactement un.
    expect(problemesChrono([ecran("question", 1), ecran("reponse", 0)], null)).toEqual([]);
    expect(problemesChrono([ecran("question", 0)], null)).toHaveLength(1);
    expect(problemesChrono([ecran("question", 2)], null)).toEqual(["question : 2 chronos à l’écran"]);
    // Avec une raison : aucun, et pas un de temps en temps.
    expect(problemesChrono([ecran("tour", 0)], raison)).toEqual([]);
    expect(problemesChrono([ecran("tour", 0), ecran("boum", 1)], raison)).toHaveLength(1);
  });

  it("seul « Ça va sauter » se passe de compte à rebours", () => {
    expect([...REGISTRE_MINI_JEUX.keys()].filter((id) => sansChrono(RACINE, id) !== null)).toEqual(["ca-va-sauter"]);
  });

  it("le document montre la liste à jour", () => {
    expect(readFileSync(join(RACINE, "docs/mini-jeux/normes.md"), "utf8"), "lancer « node scripts/mini-jeu/normes.mjs »").toBe(normesAJour());
  });
});

describe("« sans-fuite » quand un joueur connaît la réponse par règle", () => {
  type Vue = { auCourant: boolean; mot: string | null };
  /** Un jeu d’un seul mot : `j2` le connaît, les autres le cherchent. `fuite` : qui le voit aussi, à tort. */
  const motSecret = (fuite: "tele" | "j3" | null): ModuleMiniJeu => ({
    declaration: { ...compteJuste.declaration, id: "mot-secret" },
    creer(ctx) {
      const mot = `mystere${ctx.alea.entier(100, 999)}`;
      return {
        demarrerIntro: () => undefined,
        demarrerJeu() {
          ctx.tele.afficher({ mot: fuite === "tele" ? mot : null });
          for (const { id } of ctx.joueurs) ctx.telephone(id).afficher({ auCourant: id === "j2", mot: id === "j2" || id === fuite ? mot : null } satisfies Vue);
          ctx.horloge.apres(1_000, () => ctx.signaler.jeuTermine());
        },
        recevoir: () => undefined,
        joueurDeconnecte: () => undefined,
        joueurReconnecte: () => undefined,
        bonneReponse: () => mot,
        terminer: () => ({ classement: ctx.classer(new Map()) }),
        demarrerResultats: () => undefined,
        detruire: () => undefined,
      };
    },
    messages: S.objet({}),
    bot: { question: () => "mot", repondre: () => [] },
  });
  const mesurer = (fuite: "tele" | "j3" | null, saitLaReponse?: (vue: Vue) => boolean) =>
    mesurerFuites(motSecret(fuite), { parfait: () => null, saitLaReponse } as unknown as EssaisMiniJeu, async (p) => JSON.stringify(p.vue("tele")));
  const declare = (vue: Vue): boolean => vue.auCourant;

  it("son téléphone est dispensé s’il est déclaré, et compté comme une fuite sinon", async () => {
    expect(await mesurer(null, declare)).toMatchObject({ reponse: 0, auCourant: 1 });
    expect(await mesurer(null)).toMatchObject({ reponse: 1, auCourant: 0 });
  });

  it("une vraie fuite chez un devineur, ou à la télé, est toujours attrapée", async () => {
    expect((await mesurer("j3", declare)).reponse).toBe(1);
    expect((await mesurer("tele", declare)).reponse).toBe(1);
    // Même un jeu qui dispenserait tous ses téléphones : la télé reste contrôlée.
    expect((await mesurer("tele", () => true)).reponse).toBe(1);
  });

  it("deux téléphones au courant en même temps se voient : la borne est d’un seul", async () => {
    expect(BORNES.auCourant).toBe(1);
    expect((await mesurer("j3", (vue) => vue.mot !== null)).auCourant).toBe(2);
    expect((await mesurer(null, () => true)).auCourant).toBeGreaterThan(BORNES.auCourant);
  });
});
