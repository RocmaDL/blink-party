// « Passager clandestin », pendant le vote : une télé rechargée reprend les étiquettes là où elles en sont, et le téléphone du
// passager ne le trahit pas.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ScenarioTel } from "../apercu/scenarios";

const importer = (chemin: string) => import(new URL(chemin, import.meta.url).href);
await importer("../composants/outils/charger-tsx.mjs");
const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const { passagerClandestin } = (await importer("./passager-clandestin/index.tsx")) as typeof import("./passager-clandestin/index");
const { scenariosPassager } = (await importer("../apercu/passager-clandestin.ts")) as typeof import("../apercu/passager-clandestin");

/** L’attente de chaque étiquette, dans l’ordre d’ouverture, pour une télé qui arrive `ms` après le début du vote. */
function attentes(ms: number): number[] {
  const { etat, vue } = scenariosPassager["tele-passager-vote"]!;
  const html = renderToStaticMarkup(createElement(passagerClandestin.Tele, { vue: { ...(vue!() as object), finA: 60_000, dureeMs: 60_000 }, etat: etat(), maintenant: () => ms, envoyer: () => undefined }));
  return [...html.matchAll(/pc-etiquette__mot--ouvre" style="[^"]*animation-delay:(-?\d+)ms/g)].map((m) => Number(m[1])).sort((a, b) => a - b);
}

describe("Passager clandestin : le vote à la télé", () => {
  it("ouvre une étiquette toutes les 0,8 s", () => {
    assert.deepEqual(attentes(0), [1200, 2000, 2800, 3600, 4400, 5200, 6000, 6800, 7600, 8400]);
  });

  it("rechargée en route, garde ouvertes celles qui l’étaient", () => {
    assert.deepEqual(attentes(3_300), [-2100, -1300, -500, 300, 1100, 1900, 2700, 3500, 4300, 5100]);
  });
});

describe("Passager clandestin : le vote au téléphone", () => {
  it("rappelle son mot au passager comme aux autres, sans écrire son rôle", () => {
    const { etat, prive, vue } = scenariosPassager["tel-passager-vote"] as ScenarioTel;
    const ecran = (mot: string | null) => renderToStaticMarkup(createElement(passagerClandestin.Telephone, { vue: { ...(vue!() as object), role: mot ? "equipage" : "passager", mot }, etat: etat(), prive: prive(), joueur: etat().joueurs[0]!, maintenant: () => 0, envoyer: () => undefined }));
    assert.match(ecran("phare"), /Ton mot\u00a0: PHARE/);
    assert.match(ecran(null), /Ton mot\u00a0: AUCUN/);
    assert.doesNotMatch(ecran(null), /clandestin/i);
  });
});
