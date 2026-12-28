import { describe, expect, it } from "vitest";
import { ErreurJeu } from "../src/moteur/erreurs.js";
import { toursPour } from "../src/moteur/reglages.js";
import { creerBanc } from "./aides.js";

describe("retirer un joueur du lobby", () => {
  it("refuse les retraits hors lobby, par un non-Capitaine, de soi-même et d’un identifiant inconnu", () => {
    const banc = creerBanc({ humains: 2, bots: 1 });
    const autre = banc.partie.s.joueurs.find((j) => j.id !== banc.capitaine && !j.estBot)!;

    expect(() => banc.partie.retirerJoueur(autre.id, banc.partie.s.joueurs.find((j) => j.estBot)!.id))
      .toThrowError(new ErreurJeu("pas_capitaine", "Seul le Capitaine peut faire ça."));
    expect(() => banc.partie.retirerJoueur(banc.capitaine, banc.capitaine))
      .toThrowError(new ErreurJeu("retrait_capitaine", "Le Capitaine ne peut pas se retirer lui-même."));
    expect(() => banc.partie.retirerJoueur(banc.capitaine, "inconnu"))
      .toThrowError(new ErreurJeu("joueur_introuvable", "Ce joueur ne fait pas partie de la partie."));

    banc.partie.lancer(banc.capitaine);
    expect(() => banc.partie.retirerJoueur(banc.capitaine, autre.id))
      .toThrowError(new ErreurJeu("hors_phase", "La partie a déjà commencé."));
  });

  it("retire un bot ou un humain précis et recalcule les réglages du lobby", () => {
    const banc = creerBanc({ humains: 2, bots: 2 });
    const bot = banc.partie.s.joueurs.find((j) => j.estBot)!;
    const humain = banc.partie.s.joueurs.find((j) => !j.estBot && j.id !== banc.capitaine)!;
    const joueursAvant = banc.partie.s.joueurs.length;
    // Valeur impossible : seul un vrai recalcul la remplace, même si deux effectifs donnent le même nombre de tours.
    banc.partie.s.toursTotal = -1;

    banc.partie.retirerJoueur(banc.capitaine, bot.id);
    expect(banc.partie.s.joueurs.some((j) => j.id === bot.id)).toBe(false);
    expect(banc.partie.s.joueurs).toHaveLength(joueursAvant - 1);
    expect(banc.partie.s.toursTotal).toBe(toursPour(banc.partie.s.dureeMinutes, banc.partie.s.joueurs.length));

    banc.partie.retirerJoueur(banc.capitaine, humain.id);
    expect(banc.partie.s.joueurs.some((j) => j.id === humain.id)).toBe(false);
    expect(banc.rec.etats.at(-1)?.joueurs.map((j) => j.id)).not.toContain(humain.id);
  });
});
