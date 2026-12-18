import { describe, expect, it } from "vitest";
import { avancerJusquaPhase, creerBanc } from "./aides.js";

describe("partie complète jouée par des bots", () => {
  it.each([
    [3, 1],
    [4, 2],
    [8, 3],
  ])("%i joueurs (graine %i) jusqu’au podium", (n, graine) => {
    const banc = creerBanc({ humains: 0, bots: n - 1, graine });
    banc.partie.definirDuree(banc.capitaine, 30);
    // Le Capitaine humain compte : il faut que lui aussi joue, donc on le laisse en mode automatique (dé auto).
    banc.partie.lancer(banc.capitaine);
    avancerJusquaPhase(banc, "podium");
    const fin = banc.partie.s.fin;
    expect(fin).not.toBeNull();
    expect(fin?.classement).toHaveLength(n);
    console.log(n, "joueurs : tours", banc.partie.s.toursTotal, "classement", fin?.classement.map((c) => `${c.blinks}B/${c.pieces}p`).join(" "));
  });
});
