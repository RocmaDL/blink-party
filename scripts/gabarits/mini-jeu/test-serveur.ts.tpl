// Créé par « npm run nouveau-mini-jeu » : tests du mini-jeu « __NOM__ ».
// 1. La conformité au contrat est vérifiée par le banc commun (apps/server/tests/conformite/banc.ts) : déclaration,
//    parcours complet par le vrai moteur de joueursMin à joueursMax, bots seuls, déconnexion et retour à chaque
//    sous-phase, messages hostiles, exception dans un minuteur, rejeu à graine identique, typographie, vues.
//    Ne copiez rien : appelez le banc. Il tourne aussi pour tous les jeux du registre (conformite-mini-jeux.test.ts).
// 2. Ajoutez ci-dessous les cas propres à VOTRE règle (départage, bornes, cas limites).
import { describe, expect, it } from "vitest";
import { __CAMEL__ } from "../src/mini-jeux/__ID__.js";
import { instanceTest } from "./aides-mini-jeu.js";
import { verifierConformiteMiniJeu } from "./conformite/banc.js";

verifierConformiteMiniJeu(__CAMEL__);

describe("__NOM__ : règles propres", () => {
  it("TODO : le plus proche de la cible l’emporte, l’égalité va au plus rapide", () => {
    const { inst, h } = instanceTest(__CAMEL__, 3);
    inst.demarrerIntro();
    inst.demarrerJeu();
    inst.recevoir("j1", { valeur: 50 });
    h.avancer(10);
    inst.recevoir("j2", { valeur: 50 });
    const { classement } = inst.terminer();
    // j1 et j2 ont répondu la même chose : le plus rapide (j1) passe devant ; j3 n’a pas répondu : dernier.
    expect(classement.indexOf("j1")).toBeLessThan(classement.indexOf("j2"));
    expect(classement[2]).toBe("j3");
    inst.detruire();
  });
});
