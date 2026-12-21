// Hôte local (mode de développement « jouer ce mini-jeu seul ») : il rejoue le cycle du moteur sans salle.
import { describe, expect, it, vi } from "vitest";
import { HoteLocal, RefusHoteLocal, type EtatHoteLocal } from "../src/mini-jeux/hote-local.js";
import { compteJuste } from "../src/mini-jeux/compte-juste.js";
import { cibles } from "../src/mini-jeux/exemples/cibles.js";
import type { ModuleMiniJeu } from "../src/mini-jeux/contrat.js";

function jouer(module: ModuleMiniJeu, joueurs: number, humains: number, graine = 5) {
  const vuesTele: unknown[] = [];
  const vuesTel = new Map<string, unknown[]>();
  const journal: string[] = [];
  let dernier: EtatHoteLocal | null = null;
  const hote = new HoteLocal({
    module,
    joueurs,
    humains,
    graine,
    ecouteur: {
      vueTele: (v) => vuesTele.push(v),
      vueTelephone: (id, v) => vuesTel.set(id, [...(vuesTel.get(id) ?? []), v]),
      changement: (e) => (dernier = e),
      journal: (n, t) => journal.push(`${n}: ${t}`),
    },
  });
  return { hote, vuesTele, vuesTel, journal, etat: () => dernier ?? hote.etat() };
}

describe("hôte local", () => {
  it("joue compte-juste jusqu’au bout avec des bots seulement et rend un classement complet", () => {
    const m = jouer(compteJuste, 5, 0);
    m.hote.demarrer();
    expect(m.etat().sousPhase).toBe("intro");
    for (let i = 0; i < 400 && m.etat().sousPhase !== "termine"; i++) m.hote.avancer(500);
    const e = m.etat();
    expect(e.sousPhase).toBe("termine");
    expect(e.classement).toHaveLength(5);
    expect(new Set(e.classement).size).toBe(5);
    expect(m.journal.filter((l) => l.startsWith("erreur"))).toEqual([]);
    expect(m.vuesTele.length).toBeGreaterThan(2);
  });

  it("est reproductible : même graine, même classement", () => {
    const classer = (graine: number) => {
      const m = jouer(cibles, 6, 0, graine);
      m.hote.demarrer();
      for (let i = 0; i < 400 && m.etat().sousPhase !== "termine"; i++) m.hote.avancer(500);
      return m.etat().classement;
    };
    expect(classer(11)).toEqual(classer(11));
  });

  it("refuse un message invalide et hors phase, accepte un message valide d’un humain", () => {
    const m = jouer(compteJuste, 3, 1);
    m.hote.demarrer();
    expect(() => m.hote.envoyer("j1", { valeur: 5 })).toThrow(RefusHoteLocal); // en intro
    m.hote.forcerFin();
    expect(m.etat().sousPhase).toBe("jeu");
    expect(() => m.hote.envoyer("j1", { valeur: "x" })).toThrow("Message invalide.");
    expect(() => m.hote.envoyer("j1", { valeur: 12, intrus: 1 })).toThrow("Message invalide.");
    m.hote.envoyer("j1", { valeur: 120 });
    expect(() => m.hote.envoyer("j1", { valeur: 121 })).toThrow("Tu as déjà répondu.");
  });

  it("un humain déconnecté ne bloque pas la phase et revient avec sa dernière vue", () => {
    const m = jouer(compteJuste, 4, 2);
    m.hote.demarrer();
    m.hote.forcerFin();
    m.hote.envoyer("j1", { valeur: 100 });
    m.hote.deconnecter("j2");
    expect(m.etat().joueurs.find((j) => j.id === "j2")?.connecte).toBe(false);
    for (let i = 0; i < 200 && m.etat().sousPhase === "jeu"; i++) m.hote.avancer(500);
    expect(m.etat().sousPhase).toBe("resultats"); // tous les présents ont répondu : le jeu s’arrête sans attendre j2
    expect(m.etat().classement?.at(-1)).toBe("j2"); // le parti est classé dernier
    const avant = m.vuesTel.get("j2")?.length ?? 0;
    m.hote.reconnecter("j2");
    expect(m.vuesTel.get("j2")?.length).toBe(avant + 1);
  });

  it("annule le tour quand une exception sort du jeu", () => {
    const casse: ModuleMiniJeu = {
      ...compteJuste,
      declaration: { ...compteJuste.declaration, id: "casse" },
      creer: (ctx) => {
        const inst = compteJuste.creer(ctx);
        return { ...inst, demarrerJeu: () => { throw new Error("boum"); } };
      },
    };
    const m = jouer(casse, 3, 0);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    m.hote.demarrer();
    m.hote.forcerFin();
    expect(m.etat().sousPhase).toBe("annule");
    expect(m.journal.some((l) => l.includes("boum"))).toBe(true);
  });

  it("annule quand le classement rendu est invalide", () => {
    const faux: ModuleMiniJeu = {
      ...compteJuste,
      declaration: { ...compteJuste.declaration, id: "faux" },
      creer: (ctx) => ({ ...compteJuste.creer(ctx), terminer: () => ({ classement: ["j1"] }) }),
    };
    const m = jouer(faux, 3, 0);
    m.hote.demarrer();
    m.hote.forcerFin();
    m.hote.forcerFin();
    expect(m.etat().sousPhase).toBe("annule");
  });

  it("refuse un nombre de joueurs hors des bornes du jeu", () => {
    expect(() => jouer(compteJuste, 2, 0)).toThrow(/de 3 à 8/);
  });
});
