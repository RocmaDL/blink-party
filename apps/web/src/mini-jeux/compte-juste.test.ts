// « Compte juste » : ce que dit la voix off, vue après vue, et qui gagne à la révélation.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import type { PotCompteJuste, VueTeleCompteJuste } from "@blink/shared";

const { voixCompte } = (await import(new URL("./compte-juste/voix.ts", import.meta.url).href)) as typeof import("./compte-juste/voix");

const pot: PotCompteJuste = { pot: 2, pots: 5, essai: false, dernier: false, points: 100, mode: "tri" };
const montre: VueTeleCompteJuste = { etape: "montre", ...pot, debutA: 0, ouvre: 1500, ferme: 6600, pieces: 20, des: 5, depart: null, mouvements: [] };
const saisie: VueTeleCompteJuste = { etape: "saisie", ...pot, finA: 60_000, dureeMs: 60_000, depart: null, repondus: [], attendus: ["j1", "j2"] };
const revelation = (...valeurs: (number | null)[]): VueTeleCompteJuste => ({ etape: "revelation", ...pot, bonNombre: 20, des: 5, reponses: valeurs.map((valeur, i) => ({ joueurId: `j${i}`, valeur, ecart: valeur, gain: 0 })) });
const classement: VueTeleCompteJuste = { etape: "classement", points: 300, dernier: true, classement: [] };

describe("Compte juste : la voix", () => {
  it("se tait à la première vue reçue, et quand une réponse de plus arrive", () => {
    for (const v of [montre, saisie, revelation(1), classement]) assert.deepEqual(voixCompte(v, null), []);
    assert.deepEqual(voixCompte({ ...saisie, repondus: ["j1"], attendus: ["j2"] }, saisie), []);
    assert.deepEqual(voixCompte(null, saisie), []);
  });

  it("annonce le pot, pose la question, puis presse dix secondes avant la fin", () => {
    assert.deepEqual(voixCompte(montre, revelation(1)), [{ id: "compte.compte", urgente: true }]);
    // La première manche ne coupe pas « D’abord, un essai pour rire. », dit au même instant.
    assert.deepEqual(voixCompte(montre, { etape: "intro", regle: "", rappel: false }), [{ id: "compte.compte", urgente: false }]);
    assert.deepEqual(voixCompte(saisie, montre), [{ id: "compte.combien", urgente: true }, { id: "commun.temps", dansMs: 50_000 }]);
    assert.deepEqual(voixCompte({ ...saisie, dureeMs: 8_000 }, montre), [{ id: "compte.combien", urgente: true }]);
  });

  it("à la révélation, parle toujours : c’est ce qui annule « Plus que quelques secondes »", () => {
    assert.deepEqual(voixCompte(revelation(20, 21), saisie), [{ id: "commun.tout_le_monde" }]);
    assert.deepEqual(voixCompte(revelation(20, null), saisie), [{ id: "commun.regarde_tele" }]);
  });

  it("annonce le dernier pot", () => {
    assert.deepEqual(voixCompte(classement, revelation(1)), [{ id: "commun.derniere_manche" }]);
  });

  it("ne cite que des répliques qui existent", () => {
    const textes = JSON.parse(readFileSync(new URL("../../../../outils/voix/repliques.json", import.meta.url), "utf8")) as Record<string, string>;
    const dites = [voixCompte(montre, saisie), voixCompte(saisie, montre), voixCompte(revelation(1), saisie), voixCompte(revelation(null), saisie), voixCompte(classement, saisie)].flat();
    for (const { id } of dites) assert.ok(textes[id], id);
  });
});

describe("Compte juste : la révélation à la télé", () => {
  it("tous montrent leur nombre, seul le plus proche bondit, à deux s’ils sont à égalité", async () => {
    await import(new URL("../composants/outils/charger-tsx.mjs", import.meta.url).href);
    const { createElement } = await import("react");
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { compteJuste } = (await import(new URL("./compte-juste/index.tsx", import.meta.url).href)) as typeof import("./compte-juste/index");
    const { scenariosCompte } = (await import(new URL("../apercu/compte-juste.ts", import.meta.url).href)) as typeof import("../apercu/compte-juste");
    const { etat, vue } = scenariosCompte["tele-mj-reponse-perce"]!;
    const html = renderToStaticMarkup(createElement(compteJuste.Tele, { vue: vue!() as object, etat: etat(), maintenant: () => 0, envoyer: () => undefined }));
    const dits = (genre: string) => [...html.matchAll(new RegExp(`class="cj-mot--${genre} cj-mot".*?cj-mot__dit">(\\d+)`, "g"))].map((m) => Number(m[1])).sort((a, b) => a - b);
    assert.deepEqual(dits("premier"), [36, 38]);
    assert.deepEqual(dits("autre"), [20, 25, 33, 39, 40, 42, 45, 51]);
  });
});
