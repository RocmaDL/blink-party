// Lire le parcours : cases visibles, cases atteignables, chemin en mots, fiche d’une case.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { EtatPublic, JoueurPublic, Plateau } from "@blink/shared";

const importer = (chemin: string) => import(new URL(chemin, import.meta.url).href);
await importer("../composants/outils/charger-tsx.mjs");
const P = (await importer("./parcours.ts")) as typeof import("./parcours");
const { NOUVEAUTES, PLATEAU_POTAGER_SATURNE, navettesOuvertesAuTour } = await import("@blink/shared");
type Cliche = import("./carte").Cliche;

const plateau = PLATEAU_POTAGER_SATURNE;
const joueur = (id: string, pieces = 20, x: Partial<JoueurPublic> = {}) => ({ id, pseudo: id === "moi" ? "Moi" : "Léa", couleur: "corail", pieces, effets: [], ...x }) as unknown as JoueurPublic;
const etat = (x: Partial<EtatPublic> = {}, p: Partial<EtatPublic["plateau"]> = {}) =>
  ({
    phase: "tour_joueur", etape: "choix", tour: 3, ordre: ["lea", "moi"], joueurActifId: "lea", joueurs: [joueur("moi"), joueur("lea")],
    plateau: { id: plateau.id, navetteOuverte: 1, navettesOuvertes: [1, 2], caseBlink: "P19", prixBlink: 20, nouveautes: [...NOUVEAUTES], ...p }, ...x,
  }) as unknown as EtatPublic;
const montre = (moi: string | null, x: Partial<Cliche["decor"]> = {}, lea: string | null = null): Cliche => ({ positions: { moi, lea }, caseBlink: "P19", decor: { tournesol: "est", citerne: 17, pousses: [], ...x } });
/** Une ligne droite A→B→C→D→E→F→G→H, avec un détour B→X→D. */
const ligne = { liens: [..."ABCDEFG"].map((c, i) => ({ de: c, vers: "ABCDEFGH"[i + 1]! })).concat([{ de: "B", vers: "X" }, { de: "X", vers: "D" }]) } as Pick<Plateau, "liens">;

describe("le plateau d’aujourd’hui", () => {
  it("une case pas encore ouverte se montre comme une petite case, sans rien annoncer", () => {
    const debut = P.plateauVisible(plateau, []);
    const types = new Set(debut.cases.map((c) => c.type));
    for (const t of ["boutique", "chaos", "serre", "lunette", "vol_blink", "cueillette"] as const) assert.ok(!types.has(t), t);
    assert.ok(types.has("petite"));
    assert.equal(P.plateauVisible(plateau, undefined), plateau, "un serveur plus ancien : tout est ouvert");
    assert.deepEqual(P.plateauVisible(plateau, [...NOUVEAUTES]).cases.map((c) => c.type), plateau.cases.map((c) => c.type));
  });

  it("aucune navette à quai avant qu’elles arrivent", () => {
    assert.deepEqual(P.navettesAQuai(etat({}, { nouveautes: [] })), []);
    assert.deepEqual(P.navettesAQuai(etat()), [1, 2]);
  });
});

describe("où mène mon prochain dé", () => {
  it("toutes les routes comptent, et chaque case dit les nombres qui y mènent", () => {
    const m = P.casesAtteignables(ligne, "A", []);
    assert.deepEqual(m.get("B"), [1]);
    assert.deepEqual(m.get("C"), [2]);
    assert.deepEqual(m.get("X"), [2]);
    assert.deepEqual(m.get("D"), [3], "deux routes de même longueur : un seul nombre");
    assert.deepEqual(m.get("G"), [6]);
    assert.equal(m.has("H"), false);
    assert.equal(P.casesAtteignables(ligne, null, []).size, 0);
  });

  it("ancré, le dé compte pour moitié, arrondi au supérieur", () => {
    const m = P.casesAtteignables(ligne, "A", [], null, true);
    assert.deepEqual([m.get("B"), m.get("C"), m.get("D"), m.has("E")], [[1, 2], [3, 4], [5, 6], false]);
  });

  it("les navettes sont celles du tour où je lancerai : après mon tour, celles de la manche suivante", () => {
    assert.deepEqual(P.navettesDeMonDe(etat(), "moi"), [1, 2], "je n’ai pas encore joué");
    assert.deepEqual(P.navettesDeMonDe(etat({ joueurActifId: "moi", ordre: ["lea", "moi"] }), "lea"), navettesOuvertesAuTour(4, 2));
    assert.deepEqual(P.navettesDeMonDe(etat({ joueurActifId: "moi", etape: "choix" }), "moi"), [1, 2], "mon dé n’est pas parti");
    assert.deepEqual(P.navettesDeMonDe(etat({ joueurActifId: "moi", etape: "case" }), "moi"), navettesOuvertesAuTour(4, 2));
  });

  it("chaque case du vrai plateau se rejoint depuis le départ, et six pas suffisent aux cases atteignables", () => {
    for (const c of plateau.cases) {
      for (const [id, faces] of P.casesAtteignables(plateau, c.id, [1, 2])) {
        assert.ok(plateau.cases.some((x) => x.id === id));
        assert.ok(faces.length > 0 && faces.every((f) => f >= 1 && f <= 6));
      }
    }
  });
});

describe("le chemin, en mots", () => {
  it("les pas et les nombres du dé", () => {
    assert.equal(P.phraseChemin({ pas: 3, faces: [3], peage: null }), "À 3\u00A0cases de toi. Fais un\u00A03 pour tomber dessus.");
    assert.equal(P.phraseChemin({ pas: 1, faces: [1, 2], peage: null }), "À 1\u00A0case de toi. Fais un\u00A01 ou un\u00A02 pour tomber dessus.");
    assert.equal(P.phraseChemin({ pas: 12, faces: [], peage: null }), "À 12\u00A0cases de toi.");
    assert.equal(P.phraseChemin({ pas: 0, faces: [], peage: null }), "Tu es dessus.");
    assert.match(P.phraseChemin({ pas: null, faces: [], peage: null }), /Aucune route ouverte/);
    assert.match(P.phraseChemin({ pas: 2, faces: [2], peage: 5 }), /^À 2\u00A0cases de toi, en payant 5\u00A0pièces au Tournesol\./);
  });

  it("la route fermée du Tournesol ne compte que si j’ai de quoi la payer", () => {
    const est = plateau.liens.find((l) => l.aiguillage === "est")!;
    const ouest = plateau.liens.find((l) => l.aiguillage === "ouest")!;
    assert.deepEqual(P.cheminVers(plateau, est.de, est.vers, [], "est", true), { pas: 1, faces: [1], peage: null });
    assert.deepEqual(P.cheminVers(plateau, ouest.de, ouest.vers, [], "est", true), { pas: 1, faces: [1], peage: 5 });
    assert.notDeepEqual(P.cheminVers(plateau, ouest.de, ouest.vers, [], "est", false).faces, [1]);
  });
});

describe("la fiche d’une case", () => {
  const fiche = (id: string, e = etat(), m = montre("P01")) => P.ficheDeCase(e, P.plateauVisible(plateau, e.plateau.nouveautes), m, e.joueurs[0]!, id)!;
  const case1 = (type: string) => plateau.cases.find((c) => c.type === type)!.id;

  it("chaque case du plateau a un titre et une phrase, avec un vrai montant là où il y en a un", () => {
    for (const c of plateau.cases) {
      const f = fiche(c.id);
      assert.ok(f.titre.length > 3 && f.effet.endsWith("."), `${c.id} : ${f.titre}, ${f.effet}`);
      assert.doesNotMatch(f.effet, /undefined|NaN|[^\u00A0] (pièces?|[:;?!])/, c.id);
    }
    assert.equal(P.ficheDeCase(etat(), plateau, montre("P01"), joueur("moi"), "inconnue"), null);
  });

  it("au Crépuscule, bleue et rouge doublent, la petite case non", () => {
    const soir = { citerne: 0, crepuscule: true, prixBlink: 20 };
    const jour = { ...soir, crepuscule: false };
    assert.deepEqual([P.effetCase("bleue", jour), P.effetCase("bleue", soir)].map((t) => t.slice(0, 2)), ["+4", "+8"]);
    assert.deepEqual([P.effetCase("rouge", jour), P.effetCase("rouge", soir)].map((t) => t.slice(0, 2)), ["−2", "−4"]);
    assert.equal(P.effetCase("petite", jour), P.effetCase("petite", soir));
  });

  it("le Blink dit son prix et ce qui me manque", () => {
    assert.match(fiche("P19").notes[0]!.texte, /20\u00A0pièces\. Passer dessus suffit/);
    const pauvre = etat({ joueurs: [joueur("moi", 13), joueur("lea")] });
    assert.match(fiche("P19", pauvre).notes[0]!.texte, /Il t’en manque 7\./);
  });

  it("une case fermée se lit comme une petite case, et ne dit rien de ce qui viendra", () => {
    const f = fiche(case1("boutique"), etat({}, { nouveautes: [] }));
    assert.deepEqual([f.titre, f.type], ["Petite case", "petite"]);
    assert.match(f.effet, /^\+2\u00A0pièces/);
  });

  it("pièges, Pousses et navettes à quai, avec qui les a posés ; les joueurs dessus", () => {
    const id = case1("bleue");
    const e = etat({ pieges: [{ caseId: id, poseurId: "lea", jusquAuTour: 5 }] });
    const f = fiche(id, e, montre("P01", { pousses: [{ caseId: id, joueurId: "moi" }] }, id));
    assert.deepEqual(f.notes.map((n) => n.genre), ["piege", "pousse"]);
    assert.match(f.notes[0]!.texte, /Peau de banane de Léa\u00A0: −5\u00A0pièces/);
    assert.match(f.notes[1]!.texte, /^Ta Pousse/);
    assert.deepEqual(f.occupants.map((j) => j.id), ["lea"]);
    const quai = plateau.liens.find((l) => l.navette === 1)!;
    assert.ok(fiche(quai.de).notes.some((n) => n.genre === "navette"));
    assert.ok(!fiche(quai.de, etat({}, { nouveautes: [] })).notes.some((n) => n.genre === "navette"));
  });
});
