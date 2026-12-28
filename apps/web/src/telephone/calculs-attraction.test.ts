import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ActionAttendue, AttractionPublique, EtatPrive, EtatPublic, OptionAttraction } from "@blink/shared";

const A = (await import(new URL("./calculs-attraction.ts", import.meta.url).href)) as typeof import("./calculs-attraction");

const option = (id: string, surcharge: Partial<OptionAttraction> = {}): OptionAttraction => ({ id, libelle: id, disponible: true, ...surcharge });
const refus = (id: string, raison: string) => option(id, { disponible: false, raison });
const verger = (panier: number, cueillies: number): AttractionPublique => ({ id: "cueillette", joueurId: "a", nom: "La Cueillette", consigne: "", options: [], cueillette: { panier, cueillies, pommes: 6 }, finA: null });

describe("panneau des attractions", () => {
  it("la Pie demande quoi, puis à qui, avec le prix du Blink", () => {
    const [pieces, blink] = A.choixPie([option("pieces:b"), refus("pieces:c", "Aucune pièce"), option("blink:b", { prix: 70 }), refus("blink:c", "Protégé")]);
    assert.deepEqual([pieces!.prix, pieces!.raison, pieces!.victimes.length], [0, null, 2]);
    assert.deepEqual([blink!.prix, blink!.raison, blink!.victimes.map((o) => o.id)], [70, null, ["blink:b", "blink:c"]]);
  });

  it("la Pie grise un butin impossible, avec la raison du serveur quand c’est la même pour tous", () => {
    const [pieces, blink] = A.choixPie([refus("pieces:b", "Protégé"), refus("pieces:c", "Aucune pièce"), refus("blink:b", "Il te manque 12\u00A0pièces"), refus("blink:c", "Il te manque 12\u00A0pièces")]);
    assert.equal(pieces!.raison, "Aucune pièce à prendre");
    assert.equal(blink!.raison, "Il te manque 12\u00A0pièces");
    assert.deepEqual(A.choixPie([]).map((c) => [c.prix, c.raison]), [[0, "Personne à viser"], [0, "Personne à viser"]]);
  });

  it("l’arbre compte ses pommes, véreuse comprise", () => {
    assert.equal(A.pommesRestantes({ panier: 0, cueillies: 0, pommes: 6 }), 6);
    assert.equal(A.pommesRestantes({ panier: 9, cueillies: 3, pommes: 6 }), 3);
  });

  it("entre deux pommes, le téléphone garde l’ancien panier et ne dévoile rien", () => {
    const avant = verger(3, 1);
    const etat = (surcharge: Partial<EtatPublic> = {}) => ({ phase: "tour_joueur", etape: "attraction", attraction: verger(6, 2), ...surcharge }) as EtatPublic;
    const prive = { joueurId: "a" } as EtatPrive;
    const attente: ActionAttendue = { type: "attente" };
    assert.equal(A.attractionFigee(etat(), prive, attente, avant), avant);
    assert.equal(A.attractionFigee(etat(), prive, { type: "attraction", attraction: verger(6, 2) }, avant), null, "nouvelle question : elle s’affiche");
    assert.equal(A.attractionFigee(etat({ etape: "fin", attraction: null }), prive, attente, avant), null, "halte finie");
    assert.equal(A.attractionFigee(etat({ attraction: { ...verger(0, 0), id: "pie" } }), prive, attente, avant), null, "une autre attraction");
    assert.equal(A.attractionFigee(etat(), { joueurId: "b" } as EtatPrive, attente, avant), null, "le téléphone d’un autre");
    assert.equal(A.attractionFigee(etat(), prive, attente, null), null);
  });

  it("le nom du lieu entre dans une phrase", () => {
    assert.equal(A.lieuDe({ nom: "La Pie" }), "à la Pie");
  });
});
