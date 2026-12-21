// Jugement des réponses tapées du blind test (apps/server/src/mini-jeux/blind-test-reponse.ts).
import { describe, expect, it } from "vitest";
import { artistesAcceptes, distance, juger, normaliser } from "../src/mini-jeux/blind-test-reponse.js";

const mous = { titre: "Criminel", artiste: "Mous-K", invites: ["SDM"] };
const tiakola = { titre: "Jet Lag", artiste: "Tiakola & Jorja Smith" };
const celine = { titre: "Pour que tu m’aimes encore", artiste: "Celine Dion" };
const beatles = { titre: "Hey Jude", artiste: "The Beatles" };
const apt = { titre: "APT.", artiste: "ROSÉ & Bruno Mars" };

describe("blind test : normalisation et distance", () => {
  it("retire accents, casse, ponctuation, article de tête, parenthèses et feat.", () => {
    expect(normaliser("Pour que tu m’aimes encore")).toBe("pour que tu m aimes encore");
    expect(normaliser("The Beatles")).toBe("beatles");
    expect(normaliser("Closer (feat. Halsey)")).toBe("closer");
    expect(normaliser("Bill Haley & His Comets")).toBe("bill haley his comets");
    expect(normaliser("  BANTU MENTALITÉ ! ")).toBe("bantu mentalite");
  });
  it("compte une transposition comme une seule faute", () => {
    expect(distance("criminel", "crimniel")).toBe(1);
    expect(distance("jude", "jdue")).toBe(1);
    expect(distance("abc", "abc")).toBe(0);
    expect(distance("", "abc")).toBe(3);
  });
});

describe("blind test : verdict", () => {
  it("le titre exact, sans accent ni majuscule, vaut le titre", () => {
    expect(juger("criminel", mous)).toBe("titre");
    expect(juger("POUR QUE TU MAIMES ENCORE", celine)).toBe("titre");
    expect(juger("pour que tu m'aimes encore", celine)).toBe("titre");
  });
  it("tolère quelques fautes de frappe selon la longueur", () => {
    expect(juger("crimimel", mous)).toBe("titre");
    expect(juger("hey jdue", beatles)).toBe("titre");
    expect(juger("pour que tu maime encor", celine)).toBe("titre");
    expect(juger("jetlag", tiakola)).toBe("titre");
  });
  it("un titre très court exige l’orthographe exacte", () => {
    expect(juger("apt", apt)).toBe("titre");
    expect(juger("apr", apt)).toBe("rate");
  });
  it("accepte le titre cité dans une phrase plus longue", () => {
    expect(juger("c’est criminel de mous-k", mous)).toBe("titre");
  });
  it("l’artiste principal, un artiste associé ou un invité (feat.) vaut l’artiste", () => {
    expect(juger("mous k", mous)).toBe("artiste");
    expect(juger("sdm", mous)).toBe("artiste");
    expect(juger("jorja smith", tiakola)).toBe("artiste");
    expect(juger("tiakola", tiakola)).toBe("artiste");
    expect(juger("beatles", beatles)).toBe("artiste");
    expect(juger("bruno mars", apt)).toBe("artiste");
    expect(juger("celine dionne", celine)).toBe("artiste");
  });
  it("le titre l’emporte quand la réponse cite titre et artiste", () => {
    expect(juger("jet lag tiakola", tiakola)).toBe("titre");
  });
  it("refuse le reste, et une réponse vide", () => {
    expect(juger("naomi campbell", mous)).toBe("rate");
    expect(juger("", mous)).toBe("rate");
    expect(juger("!!!", mous)).toBe("rate");
    expect(juger("s", mous)).toBe("rate");
  });
  it("découpe les artistes sur « , & feat. x et »", () => {
    expect(artistesAcceptes({ titre: "T", artiste: "Justice, SZA, King Gizzard & The Lizard Wizard & Tame Impala" })).toEqual([
      "Justice",
      "SZA",
      "King Gizzard",
      "The Lizard Wizard",
      "Tame Impala",
    ]);
    expect(artistesAcceptes({ titre: "T", artiste: "Ninho x Jul" })).toEqual(["Ninho", "Jul"]);
  });
});
