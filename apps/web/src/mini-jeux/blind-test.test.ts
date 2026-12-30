// « Blind test » : ce que l’écran répond à une réponse tapée, ce qu’il dit d’un joueur, et ce que dit la voix (jamais sur l’extrait).
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describe, it } from "node:test";
import type { CategorieBlindTest, VueTelephoneBlindTest } from "@blink/shared";

await import(new URL("../composants/outils/charger-tsx.mjs", import.meta.url).href);
const t = (await import(new URL("./blind-test/textes.ts", import.meta.url).href)) as typeof import("./blind-test/textes");
const { voixBlind } = (await import(new URL("./blind-test/voix.ts", import.meta.url).href)) as typeof import("./blind-test/voix");
const repliques = JSON.parse(await readFile(new URL("../../../../outils/voix/repliques.json", import.meta.url), "utf8")) as Record<string, unknown>;

type Saisie = Extract<VueTelephoneBlindTest, { etape: "saisie" }>;
const CHANSON: CategorieBlindTest = { id: "fr-80", nom: "Années 80", precision: "Chanson française", ecran: false, demande: "Écris le titre et l’artiste." };
const FILM: CategorieBlindTest = { id: "film", nom: "Film", precision: null, ecran: true, demande: "Écris le nom du film." };

/** Retour après une réponse : ce qu’elle a trouvé, et les points de chaque case. */
function retour(categorie: CategorieBlindTest, trouve: ("principal" | "second")[], presque: "principal" | "second" | null = null) {
  const cases = [
    { cle: "principal", points: trouve.includes("principal") ? 480 : 0 },
    { cle: "second", points: trouve.includes("second") ? 450 : 0 },
  ] as Saisie["cases"];
  return t.retourEssai({ categorie, cases, dernier: { texte: "indila", trouve, presque } });
}

describe("Blind test : la réponse de l’écran à ce qu’on tape", () => {
  it("dit laquelle des deux moitiés est trouvée, et ce qu’elle rapporte", () => {
    assert.deepEqual(retour(CHANSON, ["principal"]), { variante: "succes", texte: "C’est le titre\u00a0! +480" });
    assert.deepEqual(retour(CHANSON, ["second"]), { variante: "succes", texte: "C’est l’artiste\u00a0! +450" });
    assert.deepEqual(retour(CHANSON, ["principal", "second"]), { variante: "succes", texte: "Titre et artiste\u00a0! +930" });
  });

  it("encourage quand c’est proche, sans dire la réponse", () => {
    assert.deepEqual(retour(CHANSON, [], "second"), { variante: "info", texte: "Presque\u00a0! L’artiste n’est pas loin." });
    assert.equal(retour(CHANSON, ["second"], "principal")?.texte, "C’est l’artiste\u00a0! +450. Et presque le titre.");
    assert.deepEqual(retour(CHANSON, []), { variante: "erreur", texte: "«\u00a0indila\u00a0»\u00a0: non, essaie encore." });
    const longue = t.retourEssai({ categorie: CHANSON, cases: [], dernier: { texte: "la chanson qui passe tout le temps à la radio", trouve: [], presque: null } });
    assert.equal(longue?.texte, "«\u00a0la chanson qui passe to…\u00a0»\u00a0: non, essaie encore.", "une longue réponse est citée en deux lignes");
  });

  it("parle d’un film avec ses mots, et se tait tant que rien n’est tapé", () => {
    assert.equal(retour(FILM, ["principal"])?.texte, "C’est ça\u00a0! +480");
    assert.equal(retour(FILM, ["second"])?.texte, "Bonus\u00a0! +450");
    assert.equal(retour(FILM, [], "principal")?.texte, "Presque\u00a0! Le nom n’est pas loin.");
    assert.equal(t.retourEssai({ categorie: FILM, cases: [], dernier: null }), null);
  });
});

describe("Blind test : ce qu’un joueur a trouvé", () => {
  it("s’écrit en un mot ou deux, jamais par la seule couleur", () => {
    const dire = (principal: boolean, second: boolean, ecran: boolean) => t.resumeTrouve({ principal, second }, ecran);
    assert.deepEqual([dire(true, true, false), dire(true, false, false), dire(false, true, false), dire(false, false, false)], ["tout trouvé", "titre", "artiste", "raté"]);
    assert.deepEqual([dire(true, true, true), dire(true, false, true), dire(false, true, true), dire(false, false, true)], ["trouvé, bonus", "trouvé", "bonus", "raté"]);
  });

  it("nomme la catégorie avec sa précision", () => {
    assert.equal(t.nomCategorie(CHANSON), "Années 80, chanson française");
    assert.equal(t.nomCategorie(FILM), "Film");
  });

  it("dit ce qu’on cherche sans tutoyer : la télé parle à toute la table", () => {
    assert.equal(t.ceQuonCherche(CHANSON), "Le titre et l’artiste");
    assert.equal(t.ceQuonCherche(FILM), "Le nom du film");
  });
});

describe("Blind test : la voix", () => {
  const annonce = { etape: "annonce", manche: 1, voix: "blind.ecoute" };

  it("parle à l’annonce et à la révélation, avec des répliques enregistrées", () => {
    assert.deepEqual(voixBlind(annonce, { etape: "attente" }), [{ id: "blind.ecoute" }]);
    assert.deepEqual(voixBlind({ etape: "revelation", manche: 1, voix: "blind.reponse" }, { etape: "ecoute", manche: 1 }), [{ id: "blind.reponse" }]);
    for (const id of ["blind.ecoute", "blind.reponse", "blind.film"]) assert.ok(id in repliques, id);
  });

  it("se tait pendant l’extrait, sur une vue renvoyée et sur une télé rechargée", () => {
    assert.deepEqual(voixBlind({ etape: "ecoute", manche: 1, voix: "blind.ecoute" }, annonce), []);
    assert.deepEqual(voixBlind({ ...annonce }, annonce), []);
    assert.deepEqual(voixBlind(annonce, null), []);
    assert.deepEqual(voixBlind({ etape: "annonce", manche: 2, voix: null }, annonce), []);
    assert.deepEqual(voixBlind(undefined, annonce), []);
  });
});
