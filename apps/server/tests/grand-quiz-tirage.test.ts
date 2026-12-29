import { describe, expect, it } from "vitest";
import { genererQuestion } from "../src/mini-jeux/grand-quiz/categories.js";
import { DRAPEAUX_JUMEAUX, DRAPEAUX_VOISINS } from "../src/mini-jeux/grand-quiz/drapeaux-voisins.js";
import { capitaleHomonyme } from "../src/mini-jeux/grand-quiz/generateurs.js";
import { PAYS, type Pays } from "../src/mini-jeux/grand-quiz/pays.js";
import type { IdCategorieQuiz, Niveau, QuestionQuiz } from "../src/mini-jeux/grand-quiz/question.js";
import { niveauDeLaQuestion, tirerQuestion } from "../src/mini-jeux/grand-quiz/tirage.js";
import { Alea } from "../src/moteur/alea.js";

const NIVEAUX: Niveau[] = ["facile", "moyen", "difficile"];
const GENEREES: IdCategorieQuiz[] = ["drapeaux", "capitales", "carte", "maths"];
const PAR_ISO = new Map(PAYS.map((p) => [p.iso2, p]));
const VIDE: ReadonlySet<string> = new Set();

function paysDe(q: QuestionQuiz): Pays {
  const p = PAR_ISO.get(q.cle.split(":")[1] ?? "");
  if (!p) throw new Error(`Clé sans pays : ${q.cle}`);
  return p;
}

const valeur = (c: QuestionQuiz["choix"][number]): string => ("texte" in c ? c.texte : c.drapeau);

/** Calcul de l’énoncé maths, réécrit en JavaScript. */
function calculer(enonce: string): number {
  const expr = enonce
    .replace(/^Combien font /, "")
    .replace(/\u00a0\?$/, "")
    .replace(/(\d+)\u00a0% de (\d+)/g, "($1*$2/100)")
    .replace(/×/g, "*")
    .replace(/−/g, "-")
    .replace(/(\d+)²/g, "($1**2)");
  expect(expr).toMatch(/^[\d+\-*/() ]+$/);
  return Function(`return ${expr}`)() as number;
}

function verifier(q: QuestionQuiz, categorie: IdCategorieQuiz, niveau: Niveau): void {
  expect(q.categorie).toBe(categorie);
  expect(q.niveau).toBe(niveau);
  expect([0, 1, 2, 3]).toContain(q.bonne);
  expect(new Set(q.choix.map(valeur)).size).toBe(4);
  const bonne = q.choix[q.bonne];
  if (categorie === "maths") {
    expect(q.support.forme).toBe("calcul");
    expect(Number(valeur(bonne))).toBe(calculer(q.enonce));
    for (const c of q.choix) expect(Number(valeur(c))).toBeGreaterThan(0);
    return;
  }
  const pays = paysDe(q);
  // Au facile, seulement les pays connus ; au moyen et au difficile, seulement les moins connus.
  expect(pays.connu).toBe(niveau === "facile");
  if (categorie === "drapeaux") {
    if (q.support.forme === "drapeau") {
      expect(q.support.iso2).toBe(pays.iso2);
      expect(valeur(bonne)).toBe(pays.nom);
    } else {
      expect(q.enonce).toBe(`Quel est le drapeau de ce pays\u00a0: ${pays.nom}\u00a0?`);
      expect(valeur(bonne)).toBe(pays.iso2);
    }
    const groupe = DRAPEAUX_VOISINS.find((g) => g.includes(pays.iso2));
    if (niveau === "difficile" && groupe) {
      const isoChoix = q.choix.map((c) => ("drapeau" in c ? c.drapeau : PAYS.find((p) => p.nom === c.texte)?.iso2));
      expect(isoChoix.filter((iso) => iso !== pays.iso2 && groupe.includes(iso ?? "")).length).toBeGreaterThan(0);
    }
  } else if (categorie === "capitales") {
    expect(pays.capitale).not.toBeNull();
    if (q.enonce.startsWith("Quelle")) expect(valeur(bonne)).toBe(pays.capitale);
    else {
      expect(q.enonce).toContain(pays.capitale ?? "");
      expect(valeur(bonne)).toBe(pays.nom);
    }
  } else if (categorie === "carte") {
    expect(q.support).toEqual({ forme: "carte", numerique: pays.numerique });
    expect(pays.surCarte).toBe(true);
    expect(valeur(bonne)).toBe(pays.nom);
  }
}

describe("Grand quiz : questions générées", () => {
  for (const categorie of GENEREES) {
    for (const niveau of NIVEAUX) {
      it(`${categorie} ${niveau} : 2 000 questions justes`, () => {
        const alea = new Alea(1234);
        for (let i = 0; i < 2000; i++) {
          const q = genererQuestion(categorie, niveau, alea, VIDE, {});
          expect(q).not.toBeNull();
          verifier(q as QuestionQuiz, categorie, niveau);
        }
      });
    }
  }

  it("les deux sens des drapeaux et des capitales sortent", () => {
    const alea = new Alea(5);
    const formes = new Set<string>();
    const enonces = new Set<string>();
    for (let i = 0; i < 200; i++) {
      formes.add(genererQuestion("drapeaux", "moyen", alea, VIDE, {})?.support.forme ?? "");
      enonces.add(genererQuestion("capitales", "moyen", alea, VIDE, {})?.enonce.slice(0, 2) ?? "");
    }
    expect(formes).toEqual(new Set(["drapeau", "texte"]));
    expect(enonces).toEqual(new Set(["Qu", "De"]));
  });

  it("drapeaux : les ressemblants passent en tête au difficile, pas au moyen", () => {
    const part = (niveau: Niveau): number => {
      const alea = new Alea(77);
      let avecGroupe = 0;
      let auMoinsDeux = 0;
      for (let i = 0; i < 3000; i++) {
        const q = genererQuestion("drapeaux", niveau, alea, VIDE, {}) as QuestionQuiz;
        const pays = paysDe(q);
        const groupe = DRAPEAUX_VOISINS.find((g) => g.includes(pays.iso2));
        if (!groupe || groupe.length < 3) continue;
        avecGroupe++;
        const isoChoix = q.choix.map((c) => ("drapeau" in c ? c.drapeau : PAYS.find((p) => p.nom === c.texte)?.iso2));
        if (isoChoix.filter((iso) => iso !== pays.iso2 && groupe.includes(iso ?? "")).length >= 2) auMoinsDeux++;
      }
      return auMoinsDeux / avecGroupe;
    };
    const difficile = part("difficile");
    expect(difficile).toBeGreaterThan(0.9);
    expect(part("moyen")).toBeLessThan(difficile / 2);
  });

  it("facile : pays connu, mais des leurres peu connus du même continent sortent souvent", () => {
    for (const categorie of ["drapeaux", "capitales", "carte"] as const) {
      let avecInconnu = 0;
      for (let graine = 0; graine < 30; graine++) {
        const alea = new Alea(graine);
        for (let i = 0; i < 20; i++) {
          const q = genererQuestion(categorie, "facile", alea, VIDE, {}) as QuestionQuiz;
          const pays = paysDe(q);
          const leurres = q.choix.filter((_, j) => j !== q.bonne).map((c) => PAYS.find((x) => x.nom === valeur(c) || x.capitale === valeur(c) || x.iso2 === valeur(c)));
          for (const p of leurres) expect(p).toBeDefined();
          if (leurres.some((p) => p && !p.connu && p.continent === pays.continent)) avecInconnu++;
        }
      }
      expect(avecInconnu / 600, categorie).toBeGreaterThan(0.5);
    }
  });

  it("capitales et carte : au difficile, les leurres sont des pays peu connus du même continent, pas au moyen", () => {
    const part = (categorie: IdCategorieQuiz, niveau: Niveau): number => {
      const alea = new Alea(31);
      let obscurs = 0;
      let total = 0;
      for (let i = 0; i < 2000; i++) {
        const q = genererQuestion(categorie, niveau, alea, VIDE, {}) as QuestionQuiz;
        const pays = paysDe(q);
        // Le pays de chaque leurre, retrouvé par son nom ou sa capitale.
        for (const c of q.choix.filter((_, j) => j !== q.bonne)) {
          const p = PAYS.find((x) => x.nom === valeur(c) || x.capitale === valeur(c));
          total++;
          if (p && !p.connu && p.continent === pays.continent) obscurs++;
        }
      }
      return obscurs / total;
    };
    for (const categorie of ["capitales", "carte"] as const) {
      const difficile = part(categorie, "difficile");
      expect(difficile, categorie).toBeGreaterThan(0.95);
      expect(part(categorie, "moyen"), categorie).toBeLessThan(difficile - 0.1);
    }
  });

  it("maths : le facile n’a qu’une opération, le difficile sort ses quatre sortes plus dures", () => {
    const enonces = (niveau: Niveau): string[] => {
      const alea = new Alea(4);
      return Array.from({ length: 500 }, () => (genererQuestion("maths", niveau, alea, VIDE, {}) as QuestionQuiz).enonce);
    };
    for (const e of enonces("facile")) expect(e.match(/[+−×²]|%/g)?.length, e).toBe(1);
    const difficiles = enonces("difficile");
    const sortes = [/ \d{2} × \d{2}\u00a0/, /(15|35|45|55|65|85)\u00a0% de/, /× \d+ \+ \d+ ×/, /(2[1-9]|3[01])²/];
    for (const sorte of sortes) expect(difficiles.some((e) => sorte.test(e)), String(sorte)).toBe(true);
    for (const e of difficiles) expect(sortes.some((sorte) => sorte.test(e)), e).toBe(true);
  });

  it("maths : aucun choix à quatre chiffres", () => {
    const alea = new Alea(11);
    for (const niveau of NIVEAUX) {
      for (let i = 0; i < 2000; i++) {
        const q = genererQuestion("maths", niveau, alea, VIDE, {}) as QuestionQuiz;
        for (const c of q.choix) expect(Number(valeur(c))).toBeLessThan(1000);
      }
    }
  });

  it("drapeaux : deux drapeaux jumeaux jamais proposés ensemble, dans les deux sens", () => {
    const formes = new Set<string>();
    let avecJumeau = 0;
    for (const niveau of NIVEAUX) {
      for (let graine = 0; graine < 40; graine++) {
        const alea = new Alea(graine);
        for (let i = 0; i < 200; i++) {
          const q = genererQuestion("drapeaux", niveau, alea, VIDE, {}) as QuestionQuiz;
          const isoChoix = new Set(q.choix.map((c) => ("drapeau" in c ? c.drapeau : PAYS.find((p) => p.nom === c.texte)?.iso2)));
          if (DRAPEAUX_JUMEAUX.some(([a]) => a === paysDe(q).iso2 || isoChoix.has(a))) avecJumeau++;
          formes.add(q.support.forme);
          for (const [a, b] of DRAPEAUX_JUMEAUX) expect(isoChoix.has(a) && isoChoix.has(b)).toBe(false);
        }
      }
    }
    expect(formes).toEqual(new Set(["drapeau", "texte"]));
    expect(avecJumeau).toBeGreaterThan(100);
  });

  it("capitales : les capitales homonymes du pays ne sont jamais posées, mais restent des leurres", () => {
    const exclus = PAYS.filter(capitaleHomonyme).map((p) => p.iso2);
    expect(new Set(exclus)).toEqual(new Set(["dz", "dj", "gw", "st", "tn", "sv", "gt", "mx", "pa", "kw", "sg", "ad", "lu", "mc", "sm"]));
    const leurres = new Set<string>();
    for (const niveau of NIVEAUX) {
      const alea = new Alea(21);
      for (let i = 0; i < 3000; i++) {
        const q = genererQuestion("capitales", niveau, alea, VIDE, {}) as QuestionQuiz;
        expect(exclus).not.toContain(paysDe(q).iso2);
        q.choix.forEach((c, j) => j !== q.bonne && leurres.add(valeur(c)));
      }
    }
    expect(leurres.has("Djibouti")).toBe(true);
  });

  it("maths : la bonne réponse n’est jamais le milieu de deux leurres", () => {
    for (const niveau of NIVEAUX) {
      for (let graine = 0; graine < 50; graine++) {
        const alea = new Alea(graine);
        for (let i = 0; i < 100; i++) {
          const q = genererQuestion("maths", niveau, alea, VIDE, {}) as QuestionQuiz;
          const bonne = Number(valeur(q.choix[q.bonne]));
          const leurres = q.choix.filter((_, j) => j !== q.bonne).map((c) => Number(valeur(c)));
          for (const x of leurres) for (const y of leurres) if (x !== y) expect(x + y).not.toBe(2 * bonne);
        }
      }
    }
  });

  it("une catégorie épuisée rend null", () => {
    const alea = new Alea(9);
    const deja = new Set(PAYS.map((p) => `carte:${p.iso2}`));
    expect(genererQuestion("carte", "moyen", alea, deja, {})).toBeNull();
  });

  it("les questions écrites : bon niveau, hors déjà posées, bonne réponse mélangée", () => {
    const ecrites = {
      histoire: [
        { niveau: "facile" as const, question: "Q0", bonne: "B0", leurres: ["L1", "L2", "L3"] as [string, string, string] },
        { niveau: "moyen" as const, question: "Q1", bonne: "B1", leurres: ["L1", "L2", "L3"] as [string, string, string] },
      ],
    };
    const alea = new Alea(3);
    const q = genererQuestion("histoire", "moyen", alea, VIDE, ecrites);
    expect(q?.cle).toBe("histoire:1");
    expect(q?.enonce).toBe("Q1");
    expect(q?.support).toEqual({ forme: "texte" });
    expect(q && valeur(q.choix[q.bonne])).toBe("B1");
    expect(genererQuestion("histoire", "moyen", alea, new Set(["histoire:1"]), ecrites)).toBeNull();
    expect(genererQuestion("histoire", "difficile", alea, VIDE, ecrites)).toBeNull();
  });
});

describe("Grand quiz : tirage", () => {
  it("niveaux sur dix questions : 3 faciles, 4 moyennes, 3 difficiles", () => {
    const niveaux = Array.from({ length: 10 }, (_, i) => niveauDeLaQuestion(i + 1, 10));
    expect(niveaux).toEqual(["facile", "facile", "facile", "moyen", "moyen", "moyen", "moyen", "difficile", "difficile", "difficile"]);
    expect(niveauDeLaQuestion(1, 1)).toBe("facile");
  });

  it("10 questions × 500 graines : catégories alternées, aucune question reposée, bonne réponse répartie", () => {
    const positions = [0, 0, 0, 0];
    const categories = new Set<IdCategorieQuiz>();
    for (let graine = 0; graine < 500; graine++) {
      const alea = new Alea(graine);
      const deja = new Set<string>();
      let precedente: IdCategorieQuiz | null = null;
      for (let n = 1; n <= 10; n++) {
        const q = tirerQuestion(n, 10, alea, precedente, deja, {});
        expect(q.categorie).not.toBe(precedente);
        expect(deja.has(q.cle)).toBe(false);
        expect(q.niveau).toBe(niveauDeLaQuestion(n, 10));
        deja.add(q.cle);
        precedente = q.categorie;
        categories.add(q.categorie);
        positions[q.bonne] = (positions[q.bonne] ?? 0) + 1;
      }
    }
    for (const p of positions) {
      expect(p / 5000).toBeGreaterThan(0.2);
      expect(p / 5000).toBeLessThan(0.3);
    }
    // Sans questions écrites, seules les catégories générées sortent.
    expect(categories).toEqual(new Set(GENEREES));
  });
});
