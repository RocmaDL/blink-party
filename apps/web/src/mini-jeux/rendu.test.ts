import assert from "node:assert/strict";
import { describe, it } from "node:test";

const importer = (chemin: string) => import(new URL(chemin, import.meta.url).href);
await importer("../composants/outils/charger-tsx.mjs");
const { prechargerMiniJeux, reactDiffere } = (await importer("./rendu.tsx")) as typeof import("./rendu");
type Module = Awaited<ReturnType<Parameters<typeof reactDiffere>[0]>>;

const jeu = { Tele: () => null, Telephone: () => null } as unknown as Module;

describe("chargement d’un mini-jeu", () => {
  it("un premier échec ne condamne pas le mini-jeu : l’essai suivant recharge", async () => {
    let essais = 0;
    const { telephone } = reactDiffere(async () => {
      if (++essais === 1) throw new Error("réseau coupé");
      return jeu;
    });
    assert.ok(telephone.type === "react");
    await assert.rejects(telephone.charger());
    assert.equal((await telephone.charger()).default, jeu.Telephone);
    await telephone.charger();
    assert.equal(essais, 2, "une fois chargé, il ne se recharge plus");
  });

  it("préchargement : tous les mini-jeux différés, et un échec ne fait pas de bruit", async () => {
    let charges = 0;
    reactDiffere(async () => (charges++, jeu));
    reactDiffere(async () => Promise.reject(new Error("réseau coupé")));
    await prechargerMiniJeux();
    assert.equal(charges, 1);
  });
});
