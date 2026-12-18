// Vérifie Prisma et les migrations sur une base jetable. Ignoré sans TEST_DATABASE_URL (les tests normaux n’ont pas besoin de base).
import { describe, expect, it } from "vitest";
import { avancerJusquaPhase, creerBanc } from "./aides.js";

const url = process.env["TEST_DATABASE_URL"];

describe.skipIf(!url)("persistance Prisma", () => {
  it("enregistre profil, partie terminée, historique et permet la reprise", async () => {
    const { PersistancePrisma } = await import("../src/persistance/prisma.js");
    const db = new PersistancePrisma(url as string);
    try {
      await db.enregistrerProfil("appareil-prisma-1", { pseudo: "Test", astre: "comete", couleur: "pomme" });
      expect((await db.profilAppareil("appareil-prisma-1"))?.astre).toBe("comete");
      const banc = creerBanc({ humains: 2, bots: 1 });
      banc.partie.definirDuree(banc.capitaine, 30);
      banc.partie.lancer(banc.capitaine);
      // Reproduit un identifiant vide non enregistré et des appareils humains encore absents de la base.
      const joueurSansAppareil = banc.partie.s.joueurs.find((j) => !j.estBot);
      if (!joueurSansAppareil) throw new Error("Le test nécessite un joueur humain.");
      joueurSansAppareil.appareilId = "";
      await db.enregistrerInstantane(banc.partie.s);
      expect((await db.chargerPartiesEnCours()).some((e) => e.partieId === banc.partie.s.partieId)).toBe(true);
      avancerJusquaPhase(banc, "podium");
      await db.enregistrerInstantane(banc.partie.s);
      await db.enregistrerEvenements(banc.partie.s.partieId, banc.rec.evenements.slice(0, 5));
      const h = await db.historique(5);
      const ligne = h.find((p) => p.id === banc.partie.s.partieId);
      expect(ligne?.statut).toBe("terminee");
      expect(ligne?.classement).toHaveLength(3);
      expect(ligne?.classement.filter((j) => j.estBot)).toHaveLength(1);
      expect(ligne?.classement[0]?.rang).toBe(1);
    } finally {
      await db.fermer();
    }
  });
});
