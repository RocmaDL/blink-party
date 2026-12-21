// Contrôle automatique des règles de DESIGN.md dans le code des mini-jeux web (voir design.ts).
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";

// Importé dynamiquement : Node exige l’extension .ts, pas TypeScript du projet.
const d = (await import(new URL("./design.ts", import.meta.url).href)) as typeof import("./design");

const regles = (nom: string, texte: string) => d.verifierFichier(nom, texte).map((p) => p.regle);

describe("contrôle DESIGN : le détecteur", () => {
  it("repère le jaune du Blink, en hexadécimal ou en rgb", () => {
    assert.deepEqual(regles("a.css", ".x { color: #ffd23f; }"), ["jaune-blink"]);
    assert.deepEqual(regles("a.tsx", 'const c = "rgb(255, 210, 63)";'), ["jaune-blink"]);
    assert.deepEqual(regles("a.css", ".x { color: #FFD23E; }"), []);
  });

  it("n’accepte que transform et opacity pour les transitions et les @keyframes", () => {
    assert.deepEqual(regles("a.css", ".x { transition: transform .2s ease, opacity .2s; }"), []);
    assert.deepEqual(regles("a.css", ".x { transition: width .2s; }"), ["mouvement"]);
    assert.deepEqual(regles("a.css", ".x { transition: all .2s; }"), ["mouvement"]);
    assert.deepEqual(regles("a.tsx", 'const s = { transition: "left 1s" };'), ["mouvement"]);
    assert.deepEqual(regles("a.css", "@keyframes a { from { transform: scale(1); opacity: 0 } to { transform: none; opacity: 1 } }"), []);
    assert.deepEqual(regles("a.css", "@keyframes a { from { left: 0 } to { left: 10px } }"), ["mouvement", "mouvement"]);
  });

  it("exige 36 px de texte sur la télé (composants Tele…, fichiers tele*.css)", () => {
    assert.deepEqual(regles("tele.css", ".x { font-size: 30px; }"), ["texte-tele"]);
    assert.deepEqual(regles("tele.css", ".x { font: 700 30px/1.2 serif; }"), ["texte-tele"]);
    assert.deepEqual(regles("tele.css", ".x { font-size: 44px; }"), []);
    assert.deepEqual(regles("a.css", ".x { font-size: 20px; }"), []); // ni télé ni téléphone : non contrôlé
    assert.deepEqual(regles("a.tsx", "function Tele() {\n  return <p style={{ fontSize: 24 }}>a</p>;\n}"), ["texte-tele"]);
    assert.deepEqual(regles("a.tsx", "function Telephone() {\n  return <p style={{ fontSize: 24 }}>a</p>;\n}"), []);
    assert.deepEqual(regles("a.tsx", "function Tele() {\n  return <p style={{ fontSize: 80 }}>a</p>;\n}"), []);
  });

  it("exige 48 px pour les boutons du téléphone", () => {
    assert.deepEqual(regles("a.tsx", "function Telephone() {\n  return <button style={{ height: 40 }} onClick={() => 1}>a</button>;\n}"), ["cible-tactile"]);
    assert.deepEqual(regles("a.tsx", "function Telephone() {\n  return <button style={{ minHeight: 64 }}>a</button>;\n}"), []);
    assert.deepEqual(regles("telephone.css", ".bouton { height: 44px; }"), ["cible-tactile"]);
    assert.deepEqual(regles("telephone.css", ".bouton { height: 48px; }"), []);
  });

  it("accepte une exception motivée sur la ligne", () => {
    assert.deepEqual(regles("a.css", ".x { color: #FFD23F; } /* design-ok: le Blink lui-même */"), []);
  });
});

describe("contrôle DESIGN : les mini-jeux du dépôt", () => {
  const dossier = fileURLToPath(new URL(".", import.meta.url));
  it("apps/web/src/mini-jeux respecte les règles vérifiables", () => {
    const problemes = d.verifierDossier(dossier);
    assert.deepEqual(problemes, [], `\n${d.formater(problemes)}`);
  });

  it("les exemples (apps/web/exemples) aussi", () => {
    const racine = fileURLToPath(new URL("../../exemples", import.meta.url));
    const problemes = d.verifierDossier(racine);
    assert.deepEqual(problemes, [], `\n${d.formater(problemes)}`);
  });

  it("couvre de vrais fichiers (le contrôle ne passe pas à vide)", () => {
    assert.ok(d.fichiersDesign(dossier).length >= 3);
  });
});
