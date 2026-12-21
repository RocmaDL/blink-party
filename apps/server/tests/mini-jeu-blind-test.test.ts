// Créé par « npm run nouveau-mini-jeu » : tests du mini-jeu « Blind test ».
// 1. La conformité au contrat est vérifiée par le banc commun (apps/server/tests/conformite/banc.ts).
// 2. Ci-dessous, les cas propres à la règle : catalogues, points du titre et de l’artiste, essais, vues des téléphones.
//    Le jugement des réponses (fautes tolérées, artistes acceptés) est testé dans blind-test-reponse.test.ts.
import { describe, expect, it } from "vitest";
import type { VueTeleBlindTest, VueTelephoneBlindTest } from "@blink/shared";
import { blindTest, cataloguesJouables, pointsArtiste, pointsTitre, tirerManches } from "../src/mini-jeux/blind-test.js";
import { CATALOGUES_BLIND_TEST } from "../src/mini-jeux/blind-test-catalogues/index.js";
import { instanceTest } from "./aides-mini-jeu.js";
import { verifierConformiteMiniJeu } from "./conformite/banc.js";

verifierConformiteMiniJeu(blindTest);

/** Hasard déterministe minimal pour tester le tirage hors moteur. */
function aleaFixe(graine: number) {
  let s = graine >>> 0;
  const suivant = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
  return {
    suivant,
    entier: (min: number, max: number) => min + Math.floor(suivant() * (max - min + 1)),
    choisir: <T,>(l: readonly T[]) => l[Math.floor(suivant() * l.length)] as T,
  };
}

type Vue = { cible: string; vue: unknown };

function derniereVueTele<E extends VueTeleBlindTest["etape"]>(vues: Vue[], etape: E) {
  const v = [...vues].reverse().find((x) => x.cible === "tele" && (x.vue as VueTeleBlindTest).etape === etape);
  return v?.vue as Extract<VueTeleBlindTest, { etape: E }> | undefined;
}

function derniereVueTel<E extends VueTelephoneBlindTest["etape"]>(vues: Vue[], joueur: string, etape: E) {
  const v = [...vues].reverse().find((x) => x.cible === joueur && (x.vue as VueTelephoneBlindTest).etape === etape);
  return v?.vue as Extract<VueTelephoneBlindTest, { etape: E }> | undefined;
}

function nouvellePartie(n = 3) {
  const t = instanceTest(blindTest, n);
  t.fixerFinJeuA(t.h.maintenant() + 150_000);
  t.inst.demarrerIntro();
  t.inst.demarrerJeu();
  return t;
}

/** Morceau de la manche 1 pour la graine de test : lu à la révélation d’une première partie identique. */
function morceauManche1(n = 3) {
  const t = nouvellePartie(n);
  t.h.avancer(20_000);
  const rev = derniereVueTele(t.vues, "revelation");
  t.inst.detruire();
  return rev!.morceau;
}

/** Premier nom de l’artiste (avant « , » ou « & »). */
const premierArtiste = (artiste: string) => artiste.split(/,|&/)[0]!.trim();

describe("Blind test : catalogues", () => {
  it("chaque catalogue a des titres distincts et des extraits https, assez pour 6 manches", () => {
    expect(CATALOGUES_BLIND_TEST.length).toBeGreaterThan(0);
    for (const c of CATALOGUES_BLIND_TEST) {
      const titres = new Set(c.morceaux.map((m) => m.titre));
      expect(titres.size, c.id).toBe(c.morceaux.length);
      expect(titres.size, c.id).toBeGreaterThanOrEqual(6);
      for (const m of c.morceaux) expect(m.extrait, `${c.id} ${m.titre}`).toMatch(/^https:\/\//);
    }
    expect(cataloguesJouables()).toHaveLength(CATALOGUES_BLIND_TEST.length);
  });

  it("écarte un catalogue trop court et tire des morceaux distincts", () => {
    const court = { id: "court", nom: "Court", morceaux: CATALOGUES_BLIND_TEST[0]!.morceaux.slice(0, 5) };
    expect(cataloguesJouables([court])).toHaveLength(0);
    const tires = tirerManches(CATALOGUES_BLIND_TEST[0]!.morceaux, 6, aleaFixe(42));
    expect(new Set(tires.map((m) => m.id)).size).toBe(6);
  });
});

describe("Blind test : points", () => {
  it("le titre vaut de 1000 (immédiat) à 500 (dernière seconde), l’artiste la moitié", () => {
    expect(pointsTitre(0)).toBe(1000);
    expect(pointsTitre(10_000)).toBe(750);
    expect(pointsTitre(20_000)).toBe(500);
    expect(pointsArtiste(0)).toBe(500);
    expect(pointsArtiste(10_000)).toBe(375);
  });

  it("titre trouvé : tous les points ; artiste : la moitié ; faux : rien", () => {
    const morceau = morceauManche1();
    const { inst, h, vues } = nouvellePartie();
    h.avancer(10_000);
    inst.recevoir("j1", { manche: 1, texte: morceau.titre.toLowerCase() });
    inst.recevoir("j2", { manche: 1, texte: premierArtiste(morceau.artiste) });
    inst.recevoir("j3", { manche: 1, texte: "zzzz" });
    expect(derniereVueTel(vues, "j1", "saisie")).toMatchObject({ trouve: "titre", points: 750 });
    expect(derniereVueTel(vues, "j2", "saisie")).toMatchObject({ trouve: "artiste", points: 375 });
    expect(derniereVueTel(vues, "j3", "saisie")).toMatchObject({ trouve: null, points: 0, dernier: { verdict: "rate" } });
    // La télé voit qui a trouvé quoi, jamais les réponses.
    const ecoute = derniereVueTele(vues, "ecoute")!;
    expect(ecoute.joueurs.map((j) => j.trouve)).toEqual(["titre", "artiste", null]);
    expect(JSON.stringify(ecoute)).not.toContain("zzzz");
    inst.detruire();
  });

  it("après l’artiste, le titre remplace les points ; après le titre, on ne rejoue plus", () => {
    const morceau = morceauManche1();
    const { inst, h, vues } = nouvellePartie();
    inst.recevoir("j1", { manche: 1, texte: premierArtiste(morceau.artiste) });
    expect(derniereVueTel(vues, "j1", "saisie")).toMatchObject({ trouve: "artiste", points: 500 });
    h.avancer(10_000);
    inst.recevoir("j1", { manche: 1, texte: morceau.titre });
    expect(derniereVueTel(vues, "j1", "saisie")).toMatchObject({ trouve: "titre", points: 750 });
    expect(inst.recevoir("j1", { manche: 1, texte: morceau.titre })).toBe("Tu as déjà trouvé le titre.");
    h.avancer(10_000);
    const rev = derniereVueTele(vues, "revelation")!;
    expect(rev.pointsManche[0]).toMatchObject({ joueurId: "j1", points: 750, trouve: "titre" });
    inst.detruire();
  });

  it("l’artiste retrouvé une deuxième fois ne rapporte rien de plus", () => {
    const morceau = morceauManche1();
    const { inst, h, vues } = nouvellePartie();
    inst.recevoir("j1", { manche: 1, texte: premierArtiste(morceau.artiste) });
    h.avancer(5_000);
    inst.recevoir("j1", { manche: 1, texte: premierArtiste(morceau.artiste) });
    expect(derniereVueTel(vues, "j1", "saisie")).toMatchObject({ trouve: "artiste", points: 500, essais: 2 });
    inst.detruire();
  });

  it("classe au score ; sans rien trouvé, derrière", () => {
    const morceau = morceauManche1(4);
    const { inst, h } = nouvellePartie(4);
    h.avancer(2_000);
    inst.recevoir("j3", { manche: 1, texte: morceau.titre });
    inst.recevoir("j1", { manche: 1, texte: premierArtiste(morceau.artiste) });
    const { classement } = inst.terminer();
    expect(classement.slice(0, 2)).toEqual(["j3", "j1"]);
    expect(new Set(classement).size).toBe(4);
    inst.detruire();
  });
});

describe("Blind test : messages et vues", () => {
  it("refuse un texte vide ou un ancien message à choix, ignore une manche passée, limite les essais", () => {
    const { inst, h } = nouvellePartie();
    expect(inst.recevoir("j1", { manche: 1, texte: "   " })).toBe("Tape un titre ou un artiste.");
    expect(inst.recevoir("j1", { manche: 1, choix: 2 })).toBe("Tape un titre ou un artiste.");
    for (let i = 0; i < 25; i++) inst.recevoir("j2", { manche: 1, texte: `essai ${i}` });
    expect(inst.recevoir("j2", { manche: 1, texte: "encore" })).toBe("Plus d’essai pour cet extrait.");
    h.avancer(25_000);
    expect(inst.recevoir("j1", { manche: 1, texte: "trop tard" })).toBeUndefined();
    inst.detruire();
  });

  it("le téléphone ne reçoit jamais la réponse ni l’extrait pendant l’écoute", () => {
    const morceau = morceauManche1();
    const { inst, vues } = nouvellePartie();
    const saisies = vues.filter((v) => v.cible !== "tele").map((v) => v.vue as VueTelephoneBlindTest).filter((v) => v.etape === "saisie");
    expect(saisies.length).toBeGreaterThan(0);
    for (const v of saisies) {
      const texte = JSON.stringify(v);
      expect(texte).not.toMatch(/https?:/);
      expect(texte).not.toContain(morceau.titre);
    }
    inst.detruire();
  });

  it("une phase de jeu raccourcie par le moteur ne joue que les manches qui tiennent", () => {
    const t = instanceTest(blindTest, 3);
    t.fixerFinJeuA(t.h.maintenant() + 55_000);
    t.inst.demarrerIntro();
    t.inst.demarrerJeu();
    t.h.avancer(50_000);
    expect(t.signaux.jeu).toBe(1);
    t.inst.terminer();
    t.inst.demarrerResultats();
    expect(derniereVueTele(t.vues, "resultats")?.manches).toBe(2);
    t.inst.detruire();
  });
});
