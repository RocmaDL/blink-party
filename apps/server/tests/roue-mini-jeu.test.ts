// Roue des mini-jeux à la télé : le serveur tire à l’entrée de `transition_mini_jeu`, publie le résultat, et laisse à la
// roue le temps de se poser quand une télé regarde.
import { dureeMs } from "@blink/shared";
import { afterEach, describe, expect, it } from "vitest";
import { REGISTRE_MINI_JEUX } from "../src/mini-jeux/index.js";
import { mettreEnPause, reprendre } from "../src/moteur/secours.js";
import { construireEtatPublic } from "../src/moteur/vues.js";
import { avancerJusqua, banc3, type Banc } from "./aides.js";

afterEach(() => {
  delete process.env["BLINK_MINI_JEU"];
});

const SANS_TELE_MS = 5000; // `transitionMiniJeuMs`
const AVEC_TELE_MS = dureeMs("roue_mini_jeu") + dureeMs("roue_resultat");

function jusquaLaTransition(banc: Banc): void {
  avancerJusqua(banc, () => banc.partie.s.phase === "transition_mini_jeu", undefined, 50);
}
const roue = (banc: Banc) => construireEtatPublic(banc.partie).roueMiniJeu;
/** Temps passé en `transition_mini_jeu` à partir de maintenant. */
function duree(banc: Banc): number {
  const debut = banc.horloge.maintenant();
  avancerJusqua(banc, () => banc.partie.s.phase !== "transition_mini_jeu", undefined, 50);
  return banc.horloge.maintenant() - debut;
}

describe("roue des mini-jeux", () => {
  it("montre tous les mini-jeux jouables du registre, et le jeu qui suit est celui qu’elle désigne", () => {
    const banc = banc3();
    let precedent = "";
    for (let tour = 0; tour < 3; tour++) {
      jusquaLaTransition(banc);
      const r = roue(banc)!;
      expect(r.choix.map((c) => c.id)).toEqual([...REGISTRE_MINI_JEUX.keys()]);
      expect(r.choix.map((c) => c.nom)).toEqual([...REGISTRE_MINI_JEUX.values()].map((m) => m.declaration.nom.fr));
      expect(r.tireId).not.toBe(precedent);
      precedent = r.tireId;
      avancerJusqua(banc, () => banc.partie.s.phase === "mini_jeu", undefined, 50);
      expect(banc.partie.s.miniJeu?.id).toBe(r.tireId);
      expect(roue(banc)).toBeUndefined();
    }
  });

  it("n’ajoute aucune attente sans télé", () => {
    const banc = banc3();
    jusquaLaTransition(banc);
    expect(roue(banc)!.arretA).toBeNull();
    expect(duree(banc)).toBe(SANS_TELE_MS);
  });

  it("laisse à la roue le temps de se poser quand une télé regarde, même sans plateau 3D", () => {
    const banc = banc3();
    banc.partie.teleArrivee();
    banc.partie.telePlateau(false);
    jusquaLaTransition(banc);
    const reste = banc.partie.s.phaseFinA! - banc.horloge.maintenant();
    expect(reste).toBeGreaterThan(AVEC_TELE_MS - 100);
    expect(roue(banc)!.arretA).toBe(banc.partie.s.phaseFinA! - dureeMs("roue_resultat"));
    expect(duree(banc)).toBe(reste);
  });

  it("garde son tirage et son heure d’arrêt pendant une pause", () => {
    const banc = banc3();
    banc.partie.teleArrivee();
    jusquaLaTransition(banc);
    const avant = roue(banc);
    mettreEnPause(banc.partie, null);
    banc.horloge.avancer(60_000);
    expect(banc.partie.s.phase).toBe("transition_mini_jeu");
    expect(roue(banc)).toEqual(avant);
    reprendre(banc.partie);
    avancerJusqua(banc, () => banc.partie.s.phase === "mini_jeu", undefined, 50);
    expect(banc.partie.s.miniJeu?.id).toBe(avant!.tireId);
  });

  it("suit le mini-jeu imposé par BLINK_MINI_JEU", () => {
    process.env["BLINK_MINI_JEU"] = "compte-juste";
    const banc = banc3();
    jusquaLaTransition(banc);
    expect(roue(banc)!.tireId).toBe("compte-juste");
  });
});
