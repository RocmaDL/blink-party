// Les bots rejouent à chaque nouvelle vue téléphone (contrat `messageBot(alea, joueur, vue)`).
import { describe, expect, it } from "vitest";
import { compteJuste } from "../src/mini-jeux/compte-juste.js";
import { avancerJusqua, creerBanc, forcerMiniJeux } from "./aides.js";

describe("bots et mini-jeux", () => {
  it("messageBot de Compte juste ne renvoie rien une fois la réponse envoyée", () => {
    const j = { id: "j1", pseudo: "J", avatar: "anneau", couleur: "tomate", connecte: true };
    expect(compteJuste.messageBot?.(() => 0.5, j, { etape: "saisie", valeurEnvoyee: 42 })).toBeUndefined();
    expect(compteJuste.messageBot?.(() => 0.5, j, { etape: "saisie", valeurEnvoyee: null })).toMatchObject({ valeur: expect.any(Number) });
    expect(compteJuste.messageBot?.(() => 0.5, j, { etape: "intro" })).toBeUndefined();
  });

  it("les bots répondent à Compte juste à partir de leur vue", () => {
    const banc = creerBanc({ humains: 0, bots: 2, graine: 1 });
    banc.partie.lancer(banc.capitaine);
    avancerJusqua(banc, () => banc.partie.s.miniJeu?.sousPhase === "jeu");
    banc.horloge.avancer(9000);
    const vue = banc.partie.miniJeuEnCours?.derniereVueTele as { repondus?: string[] } | undefined;
    expect(vue?.repondus).toHaveLength(2);
  });

  it("des bots jouent Passager clandestin jusqu’aux résultats", () => {
    const restaurer = forcerMiniJeux(["passager-clandestin"]);
    try {
      const banc = creerBanc({ humains: 0, bots: 3, graine: 2 });
      banc.partie.lancer(banc.capitaine);
      avancerJusqua(banc, () => banc.partie.s.miniJeu?.sousPhase === "resultats");
      const teles = banc.rec.vues.filter((v) => v.cible === "tele").map((v) => v.vue as { etape: string; aVote?: string[] });
      expect(teles.some((v) => v.etape === "vote" && v.aVote?.length === 3)).toBe(true);
      expect(teles.at(-1)?.etape).toBe("resultats");
    } finally {
      restaurer();
    }
  });
});
