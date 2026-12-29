// Vérifie Prisma et les migrations sur une base jetable. Ignoré sans TEST_DATABASE_URL (les tests normaux n’ont pas besoin de base).
import { describe, expect, it } from "vitest";
import type { Souvenir } from "@blink/shared";
import { SOUVENIRS_MAX } from "../src/moteur/souvenirs-moteur.js";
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
      banc.partie.definirDuree(banc.capitaine, 60);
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

  it("garde l’album d’une partie dans l’ordre, sans dépasser la limite, et les images de fond", async () => {
    const { PersistancePrisma } = await import("../src/persistance/prisma.js");
    const db = new PersistancePrisma(url as string);
    try {
      const banc = creerBanc({ humains: 3 });
      banc.partie.lancer(banc.capitaine);
      const { partieId, code } = banc.partie.s;
      const jeton = banc.partie.s.souvenirs!.jeton;
      const dessin = (i: number): Souvenir => ({ genre: "dessin", titre: `mot ${i}`, auteur: { pseudo: "Zoé", couleur: "tomate" }, donnees: { traits: [[i, 0.5]] } });
      expect(await db.album(jeton)).toBeNull();
      // Lancés sans attendre, comme en partie : la partie s’enregistre d’abord.
      const enregistrement = db.enregistrerInstantane(banc.partie.s);
      await db.enregistrerSouvenirs({ partieId, code, jeton, souvenirs: [dessin(0), { ...dessin(1), genre: "meme", titre: "L’été ❤️", coeurs: 3 }] });
      await enregistrement;
      const album = await db.album(jeton);
      expect(album).toMatchObject({ code, souvenirs: [dessin(0), { ...dessin(1), genre: "meme", titre: "L’été ❤️", coeurs: 3 }] });
      expect(album?.souvenirs[0]).not.toHaveProperty("coeurs");
      await db.enregistrerSouvenirs({ partieId, code, jeton, souvenirs: Array.from({ length: SOUVENIRS_MAX }, (_, i) => dessin(i + 2)) });
      const plein = (await db.album(jeton))!.souvenirs;
      expect(plein.map((x) => x.titre).slice(2)).toEqual(Array.from({ length: SOUVENIRS_MAX - 2 }, (_, i) => `mot ${i + 2}`));
      expect(await db.album("jeton-inconnu")).toBeNull();

      const contenu = Uint8Array.from({ length: 300_000 }, (_, i) => i % 256);
      await db.enregistrerImageFond("fond-1", { type: "image/jpeg", contenu: contenu.subarray(0, 10) });
      await db.enregistrerImageFond("fond-1", { type: "image/jpeg", contenu });
      const relue = await db.imageFond("fond-1");
      expect(relue?.type).toBe("image/jpeg");
      expect(Buffer.from(relue!.contenu).equals(Buffer.from(contenu))).toBe(true);
      expect(await db.imageFond("inconnue")).toBeNull();
    } finally {
      await db.fermer();
    }
  });
});
