import assert from "node:assert/strict";
import { describe, it } from "node:test";

const { construireInvitation, peutPartager } = (await import(new URL("./invitation.ts", import.meta.url).href)) as typeof import("./invitation");

describe("invitation", () => {
  const inv = construireInvitation("http://192.168.1.18:3000", "FFHA");

  it("construit le lien depuis l’origine et le code", () => {
    assert.equal(inv.lien, "http://192.168.1.18:3000/j/FFHA");
  });

  it("ignore la barre finale de l’origine et met le code en majuscules", () => {
    assert.equal(construireInvitation("https://exemple.fr/", " ffha ").lien, "https://exemple.fr/j/FFHA");
  });

  it("écrit le texte avec le code, le Wi-Fi et le lien, espaces insécables avant « ! » et « : »", () => {
    assert.equal(
      inv.texte,
      "Rejoins ma partie de Blink Party ! Code FFHA, sur le même Wi-Fi que la télé : http://192.168.1.18:3000/j/FFHA",
    );
  });

  it("encode le texte pour WhatsApp et pour le SMS", () => {
    const encode = encodeURIComponent(inv.texte);
    assert.equal(inv.whatsapp, `https://wa.me/?text=${encode}`);
    assert.equal(inv.sms, `sms:?&body=${encode}`);
    assert.ok(inv.whatsapp.includes("%C2%A0!"), "l’espace insécable est encodé");
    assert.ok(!inv.whatsapp.slice("https://wa.me/?text=".length).includes(" "));
  });

  it("ne contient aucune autre donnée que le code et le lien", () => {
    assert.equal(inv.titre, "Blink Party");
    assert.equal(inv.texte.split(" ").filter((m) => m.startsWith("http")).length, 1);
  });

  it("détecte l’API de partage", () => {
    assert.equal(peutPartager({ share: () => Promise.resolve() }), true);
    assert.equal(peutPartager({}), false);
    assert.equal(peutPartager(undefined), false);
  });
});
