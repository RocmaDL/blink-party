// Retours de la première partie (22/12/2026) : on ne regarde pas la télé et son téléphone en même temps. Ici, ce qui vaut pour
// toute la partie ; les attractions ont leur essai dans attractions.test.ts, et chaque mini-jeu dans le sien.
import { describe, expect, it } from "vitest";
import { REGISTRE_MINI_JEUX } from "../src/mini-jeux/index.js";
import { DUREES } from "../src/moteur/reglages.js";
import { avancerJusqua, bancPotager } from "./aides.js";

describe("un écran à la fois", () => {
  it("l’objet offert : le gagnant a 15 s, la télé dit qu’il choisit, puis tout repart dès son choix", () => {
    const banc = bancPotager();
    const p = banc.partie;
    avancerJusqua(banc, () => p.s.phase === "recompenses" && !!p.etatPublic().objetAChoisir, 60 * 60_000, 500);
    const gagnant = p.etatPublic().objetAChoisir!;
    expect(p.etatPublic().phaseFinA! - banc.horloge.maintenant()).toBeGreaterThan(DUREES.objetGratuitMs - 1_000);
    const action = p.etatPrive(gagnant)?.actionAttendue;
    if (action?.type !== "objet_gratuit") throw new Error("aucun objet à choisir");
    p.agir(gagnant, { type: "choisir_objet_gratuit", objet: action.propositions[0]! });
    expect(p.etatPublic().objetAChoisir).toBeUndefined();
    expect(p.etatPublic().phaseFinA! - banc.horloge.maintenant()).toBeLessThanOrEqual(2_500);
  });

  it.each([false, true])("intro d’un mini-jeu (déjà joué : %s) : règle et 15 s la première fois, rappel et 7 s ensuite", (dejaJoue) => {
    const banc = bancPotager();
    const p = banc.partie;
    if (dejaJoue) p.s.historiqueMiniJeux.push(...REGISTRE_MINI_JEUX.keys());
    avancerJusqua(banc, () => p.s.phase === "mini_jeu" && p.s.sousPhase === "intro", 60 * 60_000, 100);
    const { miniJeu, phaseFinA } = p.etatPublic();
    const { regleEnUnePhrase, rappelEnUnePhrase } = REGISTRE_MINI_JEUX.get(miniJeu!.id)!.declaration;
    expect(miniJeu!.regle).toBe((dejaJoue ? rappelEnUnePhrase : regleEnUnePhrase).fr);
    const reste = phaseFinA! - banc.horloge.maintenant();
    const prevu = dejaJoue ? 7_000 : DUREES.introMiniJeuMs;
    expect(reste).toBeGreaterThan(prevu - 200);
    expect(reste).toBeLessThanOrEqual(prevu);
  });
});
