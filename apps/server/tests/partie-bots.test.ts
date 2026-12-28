import { describe, expect, it } from "vitest";
import { PLATEAU_POTAGER_SATURNE } from "@blink/shared";
import { GraphePlateau } from "../src/moteur/plateau.js";
import { avancerJusquaPhase, creerBanc } from "./aides.js";

describe("partie complète jouée par des bots", () => {
  it("3 joueurs (graine 1) jusqu’au podium sur l’Anneau", () => {
    const banc = creerBanc({ humains: 0, bots: 2, graine: 1 });
    banc.partie.definirDuree(banc.capitaine, 60);
    banc.partie.lancer(banc.capitaine);
    avancerJusquaPhase(banc, "podium");
    expect(banc.partie.s.fin?.classement).toHaveLength(3);
  });

  it.each([
    [4, 2],
    [8, 3],
  ])("%i joueurs (graine %i) jusqu’au podium sur Potager de Saturne", (n, graine) => {
    const banc = creerBanc({
      humains: 0,
      bots: n - 1,
      graine,
      partie: { plateau: new GraphePlateau(PLATEAU_POTAGER_SATURNE) },
    });
    expect(banc.partie.graphe.plateau.id).toBe("potager-saturne");
    banc.partie.definirDuree(banc.capitaine, 60);
    // Le Capitaine humain compte : il faut que lui aussi joue, donc on le laisse en mode automatique (dé auto).
    banc.partie.lancer(banc.capitaine);
    avancerJusquaPhase(banc, "podium");
    const fin = banc.partie.s.fin;
    expect(fin).not.toBeNull();
    expect(fin?.classement).toHaveLength(n);
    console.log(n, "joueurs : tours", banc.partie.s.toursTotal, "classement", fin?.classement.map((c) => `${c.blinks}B/${c.pieces}p`).join(" "));
  });
});
