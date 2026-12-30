// Le clavier commun : les 26 lettres, les dix chiffres, les lettres repérées, la touche Envoyer.
import assert from "node:assert/strict";
import { describe, it } from "node:test";

const importer = (chemin: string) => import(new URL(chemin, import.meta.url).href);
await importer("./outils/charger-tsx.mjs");
const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const { Clavier } = (await importer("./clavier/Clavier.tsx")) as typeof import("./clavier/Clavier");

const rien = () => undefined;
const rendre = (props: Partial<Parameters<typeof Clavier>[0]> = {}) => renderToStaticMarkup(createElement(Clavier, { peutEnvoyer: true, surLettre: rien, surEffacer: rien, surEnvoyer: rien, ...props }));
const etiquettes = (html: string) => [...html.matchAll(/<button[^>]*aria-label="([^"]+)"/g)].map((m) => m[1]!);

describe("Clavier maison", () => {
  it("a les 26 lettres, une fois chacune, puis Effacer et Envoyer, et aucun champ", () => {
    const html = rendre();
    assert.equal(etiquettes(html).filter((e) => e.length === 1).sort().join(""), "ABCDEFGHIJKLMNOPQRSTUVWXYZ");
    assert.deepEqual(etiquettes(html).slice(-2), ["Effacer la dernière lettre", "Envoyer le mot"]);
    assert.doesNotMatch(html, /<input|<textarea/);
  });

  it("a les dix chiffres du pavé, dans l’ordre du téléphone", () => {
    assert.deepEqual(etiquettes(rendre({ variante: "chiffres" })), [..."123456789", "Effacer le dernier chiffre", "0", "Envoyer"]);
  });

  it("dit les lettres à repérer, et seulement elles", () => {
    const e = etiquettes(rendre({ reperes: { lettres: ["K", "W"], signe: "*", dit: "à placer" } })).filter((x) => x.includes(","));
    assert.deepEqual(e, ["K, à placer", "W, à placer"]);
  });

  it("grise Envoyer tant que le mot ne peut pas partir", () => {
    assert.match(rendre({ peutEnvoyer: false }), /aria-label="Envoyer le mot" aria-disabled="true"/);
    assert.doesNotMatch(rendre(), /aria-disabled/);
  });
});
