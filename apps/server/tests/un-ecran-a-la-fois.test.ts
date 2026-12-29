// Retours de la première partie (22/12/2026) : on ne regarde pas la télé et son téléphone en même temps. Ici, ce qui vaut pour
// toute la partie ; les attractions ont leur essai dans attractions.test.ts, et chaque mini-jeu dans le sien.
import { describe, expect, it } from "vitest";
import { REGISTRE_MINI_JEUX } from "../src/mini-jeux/index.js";
import { DUREES } from "../src/moteur/reglages.js";
import { avancerJusqua, bancPotager } from "./aides.js";

describe("un écran à la fois", () => {
  it("l’objet offert : la télé dit que le gagnant choisit, sans délai, puis tout repart dès son choix", () => {
    const banc = bancPotager();
    const p = banc.partie;
    avancerJusqua(banc, () => p.s.phase === "recompenses" && !!p.etatPublic().objetAChoisir, 60 * 60_000, 500);
    const gagnant = p.etatPublic().objetAChoisir!;
    avancerJusqua(banc, () => p.etatPublic().attente !== null, 60_000, 100);
    expect(p.etatPublic()).toMatchObject({ phaseFinA: null, attente: { joueurs: [gagnant] } });
    // Le gagnant prend le temps de lire : tout le monde a vu ses gains, la suite n’attend plus que lui.
    banc.horloge.avancer(p.durees.recompensesMs);
    const action = p.etatPrive(gagnant)?.actionAttendue;
    if (action?.type !== "objet_gratuit") throw new Error("aucun objet à choisir");
    p.agir(gagnant, { type: "choisir_objet_gratuit", objet: action.propositions[0]! });
    expect(p.etatPublic().objetAChoisir).toBeUndefined();
    expect(p.etatPublic().phaseFinA! - banc.horloge.maintenant()).toBeLessThanOrEqual(2_500);
  });

  it("l’objet offert : un gagnant très vif laisse aux autres le temps de lire leurs gains", () => {
    const banc = bancPotager();
    const p = banc.partie;
    avancerJusqua(banc, () => p.s.phase === "recompenses" && !!p.etatPublic().objetAChoisir, 60 * 60_000, 500);
    const gagnant = p.etatPublic().objetAChoisir!;
    avancerJusqua(banc, () => p.etatPublic().attente !== null, 60_000, 100);
    const ouvert = p.s.attenteDepuis!;
    const action = p.etatPrive(gagnant)?.actionAttendue;
    if (action?.type !== "objet_gratuit") throw new Error("aucun objet à choisir");
    p.agir(gagnant, { type: "choisir_objet_gratuit", objet: action.propositions[0]! });
    expect(p.etatPublic().phaseFinA! - ouvert).toBe(p.durees.recompensesMs);
  });

  it("intro d’un mini-jeu : la première fois, son film, sans compte à rebours", () => {
    const banc = bancPotager();
    const p = banc.partie;
    avancerJusqua(banc, () => p.s.phase === "mini_jeu" && p.s.sousPhase === "intro", 60 * 60_000, 100);
    const { miniJeu, phaseFinA, presentation } = p.etatPublic();
    expect(miniJeu!.regle).toBe(REGISTRE_MINI_JEUX.get(miniJeu!.id)!.declaration.regleEnUnePhrase.fr);
    expect(presentation?.id).toBe(miniJeu!.id);
    expect(phaseFinA).toBeNull();
  });

  it("intro d’un mini-jeu déjà joué : le rappel de la règle, 7 s", () => {
    const banc = bancPotager();
    const p = banc.partie;
    p.s.historiqueMiniJeux.push(...REGISTRE_MINI_JEUX.keys());
    avancerJusqua(banc, () => p.s.phase === "mini_jeu" && p.s.sousPhase === "intro", 60 * 60_000, 100);
    const { miniJeu, phaseFinA, presentation } = p.etatPublic();
    expect(miniJeu!.regle).toBe(REGISTRE_MINI_JEUX.get(miniJeu!.id)!.declaration.rappelEnUnePhrase.fr);
    expect(presentation ?? null).toBeNull();
    const reste = phaseFinA! - banc.horloge.maintenant();
    expect(reste).toBeGreaterThan(DUREES.introMiniJeuConnuMs - 200);
    expect(reste).toBeLessThanOrEqual(DUREES.introMiniJeuConnuMs);
  });
});
