// Créé par « npm run nouveau-mini-jeu » : tests du mini-jeu « __NOM__ » (contrat, liste de contrôle de la section 8).
// TODO : ajouter les cas propres à votre règle (départage, bornes, messages invalides…).
import { describe, expect, it } from "vitest";
import { ID___UPPER__ } from "@blink/shared";
import { HorlogeSimulee } from "../src/moteur/horloge.js";
import { Alea } from "../src/moteur/alea.js";
import { REGISTRE_MINI_JEUX } from "../src/mini-jeux/index.js";
import { __CAMEL__ } from "../src/mini-jeux/__ID__.js";
import type { InstanceMiniJeu } from "../src/mini-jeux/contrat.js";

function lancer(n: number, options: { graine?: number; deconnectes?: string[] } = {}) {
  const h = new HorlogeSimulee();
  const vues: { cible: string; vue: unknown }[] = [];
  const termine = { jeu: 0 };
  const joueurs = Array.from({ length: n }, (_, i) => ({
    id: `j${i + 1}`,
    pseudo: `Joueur${i + 1}`,
    avatar: "anneau",
    couleur: "tomate",
    connecte: !options.deconnectes?.includes(`j${i + 1}`),
  }));
  const inst: InstanceMiniJeu = __CAMEL__.creer({
    joueurs,
    classementActuel: [],
    nombreJoueurs: n,
    graine: options.graine ?? 7,
    reglages: { sonTele: true },
    langue: "fr",
    numeroTour: 1,
    toursTotal: 5,
    dejaJoue: false,
    horloge: { maintenant: () => h.maintenant(), apres: () => undefined },
    tele: { afficher: (vue) => vues.push({ cible: "tele", vue }) },
    telephone: (id) => ({ afficher: (vue) => vues.push({ cible: id, vue }) }),
    signaler: { introTerminee: () => undefined, jeuTermine: () => void termine.jeu++ },
  });
  return { inst, h, vues, termine, joueurs };
}

describe("__NOM__ : déclaration", () => {
  const d = __CAMEL__.declaration;
  it("est complète et dans les limites du contrat", () => {
    expect(d.id).toBe(ID___UPPER__);
    expect(d.nom.fr.length).toBeGreaterThan(0);
    expect(d.regleEnUnePhrase.fr.length).toBeGreaterThan(0);
    expect(d.rappelEnUnePhrase.fr.length).toBeGreaterThan(0);
    expect(d.regleDepartage.fr.length).toBeGreaterThan(0);
    expect(d.joueursMin).toBeGreaterThanOrEqual(3);
    expect(d.joueursMax).toBeLessThanOrEqual(8);
    expect(d.joueursMin).toBeLessThanOrEqual(d.joueursMax);
    expect(d.dureeJeuSecondes).toBeLessThanOrEqual(150);
    expect(d.dureeMaxSecondes).toBeLessThanOrEqual(240);
    expect(d.dureeMaxSecondes).toBeGreaterThan(d.dureeJeuSecondes);
  });
  it("est déclarée dans le registre du serveur", () => {
    expect(REGISTRE_MINI_JEUX.get(d.id)).toBe(__CAMEL__);
  });
});

/** Dernière vue téléphone d’un joueur : ce que le moteur passe à `messageBot`. */
function derniereVue(vues: { cible: string; vue: unknown }[], id: string): unknown {
  return vues.filter((v) => v.cible === id).at(-1)?.vue;
}

describe("__NOM__ : déroulement", () => {
  for (const n of [3, 8]) {
    it(`à ${n} joueurs : classement complet sans ex æquo, même si personne ne répond`, () => {
      const { inst, joueurs } = lancer(n);
      inst.demarrerIntro();
      inst.demarrerJeu();
      const r = inst.terminer();
      expect([...r.classement].sort()).toEqual(joueurs.map((j) => j.id).sort());
      expect(new Set(r.classement).size).toBe(n);
      inst.demarrerResultats();
      inst.detruire();
    });
  }

  it("un joueur déconnecté en cours de jeu ne bloque pas la phase", () => {
    const { inst, termine, joueurs, vues } = lancer(3);
    inst.demarrerIntro();
    inst.demarrerJeu();
    const msg = __CAMEL__.messageBot?.(() => 0.5, joueurs[0]!, derniereVue(vues, "j1"));
    inst.recevoir("j1", msg);
    inst.recevoir("j2", msg);
    expect(termine.jeu).toBe(0);
    inst.joueurDeconnecte("j3");
    expect(termine.jeu).toBe(1);
    expect(inst.terminer().classement).toHaveLength(3);
    inst.detruire();
  });

  it("refuse hors phase et les messages invalides, sans lever d’exception", () => {
    const { inst } = lancer(3);
    expect(typeof inst.recevoir("j1", { valeur: 5 })).toBe("string"); // avant le jeu
    inst.demarrerJeu();
    for (const mauvais of [null, undefined, 42, "x", {}, { valeur: "x" }, { valeur: 1.5 }, { valeur: -1e9 }]) {
      expect(() => inst.recevoir("j1", mauvais)).not.toThrow();
    }
    inst.detruire();
  });

  it("le hasard dérive de la graine seulement", () => {
    const jouer = (graine: number) => {
      const { inst, vues } = lancer(3, { graine });
      inst.demarrerIntro();
      inst.demarrerJeu();
      inst.terminer();
      inst.demarrerResultats();
      return JSON.stringify(vues);
    };
    expect(jouer(11)).toBe(jouer(11));
  });

  it("les messages des bots sont acceptés tels quels", () => {
    const { inst, joueurs, vues } = lancer(4);
    inst.demarrerJeu();
    const alea = new Alea(3);
    for (const j of joueurs) {
      const retour = inst.recevoir(j.id, __CAMEL__.messageBot?.(() => alea.suivant(), j, derniereVue(vues, j.id)));
      expect(retour).toBeUndefined();
    }
    inst.detruire();
  });
});
