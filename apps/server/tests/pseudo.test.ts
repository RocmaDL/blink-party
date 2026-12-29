// Ce qu’un téléphone (ou un farceur) peut envoyer comme pseudo.
import { describe, expect, it } from "vitest";
import { nettoyerPseudo } from "../src/moteur/pseudo.js";

describe("nettoyerPseudo", () => {
  it("garde les vrais pseudos, accents et émojis composés compris", () => {
    for (const nom of ["Zoé", "Jean-Mi", "N’Golo", "Ève 2", "李雷", "👨‍👩‍👧", "Max 🎉"]) expect(nettoyerPseudo(nom)).toBe(nom);
    expect(nettoyerPseudo("  Léa   Rose ")).toBe("Léa Rose");
  });

  it("retire ce qui ne se voit pas : le caractère nul bloquerait l’enregistrement de toute la partie", () => {
    expect(nettoyerPseudo("Lé\u0000a")).toBe("Léa");
    expect(nettoyerPseudo("\u202ETom")).toBe("Tom");
    expect(nettoyerPseudo("Tom\uD83D")).toBe("Tom");
  });

  it("un pseudo sans rien à lire est vide, donc refusé", () => {
    for (const vide of ["\u200B\u200B\u200B", "\u2060\u2060", "\u200D\u200D", "\u0000\u0001", " ", 12, null, undefined]) expect(nettoyerPseudo(vide)).toBe("");
  });
});
