// Contrôle automatique des règles de DESIGN.md dans le code des mini-jeux web (voir design.ts).
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

// Importé dynamiquement : Node exige l’extension .ts, pas TypeScript du projet.
const d = (await import(new URL("./design.ts", import.meta.url).href)) as typeof import("./design");

const regles = (nom: string, texte: string) => d.verifierFichier(nom, texte).map((p) => p.regle);

describe("contrôle DESIGN : le détecteur", () => {
  it("repère le jaune du Blink, en hexadécimal ou en rgb", () => {
    assert.deepEqual(regles("a.css", ".x { color: #ffd23f; }"), ["jaune-blink"]);
    assert.deepEqual(regles("a.tsx", 'const c = "rgb(255, 210, 63)";'), ["jaune-blink"]);
    assert.deepEqual(regles("a.css", ".x { color: #FFD23E; }"), ["couleur"]);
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
    assert.deepEqual(regles("tele.css", ".x { font: 700 30px/1.2 var(--police-texte); }"), ["texte-tele"]);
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

  it("accepte une exception motivée sur la ligne ou juste au-dessus, jamais sans raison", () => {
    assert.deepEqual(regles("a.css", ".x { color: #FFD23F; } /* design-ok: le Blink lui-même */"), []);
    assert.deepEqual(regles("a.css", "/* design-ok: le Blink lui-même */\n.x { color: #FFD23F; }"), []);
    assert.deepEqual(regles("a.css", ".x { color: #FFD23F; } /* design-ok */"), ["jaune-blink"]);
    assert.deepEqual(regles("a.css", ".x { color: #FFD23F; } /* design-ok: */"), ["jaune-blink"]);
  });

  it("refuse une couleur en dur et dit quel rôle prendre, accepte les jetons", () => {
    assert.deepEqual(regles("a.css", ".x { background: #0e1652; }"), ["couleur"]);
    assert.deepEqual(regles("a.css", ".x { background: rgb(1 2 3 / 40%); }"), ["couleur"]);
    assert.deepEqual(regles("a.css", ".x { color: white; }"), ["couleur"]);
    assert.deepEqual(regles("a.tsx", 'const a = <path fill="#fff" />;'), ["couleur"]);
    assert.deepEqual(regles("a.html", '<script>ctx.fillStyle = "#FFF3D6";</script>'), ["couleur"]);
    assert.deepEqual(regles("a.css", ".x { color: var(--texte); background: var(--papier); fill: currentColor; }"), []);
    assert.deepEqual(regles("a.css", "/* #fff */ #abc:hover { color: inherit; }"), []);
    assert.deepEqual(regles("a.tsx", 'const a = <a href="#add">1&#39;</a>; // #fff'), []);
    for (const couleur of ["#0e1652", "white"]) assert.match(d.verifierFichier("a.css", `.x { color: ${couleur}; }`)[0]!.message, /var\(--texte\)/);
  });

  it("refuse color-mix là où la télé le lirait : elle ne le connaît pas, et la couleur manquerait", () => {
    const css = ".x { background: color-mix(in srgb, var(--joueur) 80%, transparent); }";
    assert.deepEqual(["tele-duel.css", "duel.css", "telephone-duel.css"].map((f) => regles(f, css)), [["couleur"], ["couleur"], []]);
  });

  it("refuse une police, une ombre et un rayon en dur", () => {
    assert.deepEqual(regles("a.css", ".x { font-family: Arial, sans-serif; }"), ["police"]);
    assert.deepEqual(regles("a.css", ".x { font: 700 20px/1 Arial; }"), ["police"]);
    assert.deepEqual(regles("a.html", '<script>ctx.font = "700 20px system-ui";</script>'), ["police"]);
    assert.deepEqual(regles("a.css", ".x { font: 700 20px/1 var(--police-texte); font-family: inherit; }"), []);
    assert.deepEqual(regles("a.css", ".x { box-shadow: 0 4px 12px var(--c-rue); }"), ["ombre"]);
    assert.deepEqual(regles("a.css", ".x { filter: blur(4px); }"), ["ombre"]);
    assert.deepEqual(regles("a.css", ".x { box-shadow: var(--ombre-tranche); }"), []);
    assert.deepEqual(regles("a.css", ".x { border-radius: 14px; }"), ["rayon"]);
    assert.deepEqual(regles("a.tsx", "const s = { borderRadius: 12 };"), ["rayon"]);
    assert.deepEqual(regles("a.css", ".x { border-radius: 50%; } .y { border-radius: var(--r-carte); }"), []);
    assert.deepEqual(regles("a.tsx", 'const s = { borderRadius: "var(--r-carte)" };'), []);
  });

  it("refuse un rayon composé : les jetons sont elliptiques, le navigateur jetterait la ligne", () => {
    assert.deepEqual(regles("a.css", ".x { border-radius: var(--r-carte) var(--r-carte) 0 0; }"), ["rayon"]);
    assert.deepEqual(regles("a.css", ".x { border-top-left-radius: var(--r-carte); }"), ["rayon"]);
    assert.deepEqual(regles("a.tsx", 'const s = { borderRadius: "var(--r-carte) 50%" };'), ["rayon"]);
  });
});

describe("contrôle DESIGN : la bibliothèque de composants", () => {
  /** Écrit de faux mini-jeux dans un dossier temporaire et renvoie les règles signalées, avec leurs messages. */
  const controler = (fichiers: Record<string, string>) => {
    const racine = mkdtempSync(join(tmpdir(), "blink-design-"));
    try {
      for (const [nom, texte] of Object.entries(fichiers)) {
        mkdirSync(dirname(join(racine, nom)), { recursive: true });
        writeFileSync(join(racine, nom), texte);
      }
      return d.verifierDossier(racine);
    } finally {
      rmSync(racine, { recursive: true, force: true });
    }
  };
  const lireComposant = (chemin: string) => readFileSync(new URL(`../composants/${chemin}`, import.meta.url), "utf8");

  it("refuse une balise brute et nomme le composant à prendre", () => {
    const p = controler({ "duel/index.tsx": 'export function TelephoneDuel() {\n  return <button type="button">Go</button>;\n}\n' });
    assert.deepEqual(p.map((x) => x.regle), ["balise"]);
    assert.match(p[0]!.message, /Bouton/);
    assert.deepEqual(controler({ "duel/index.tsx": 'const a = <div role="progressbar" />;\n' }).map((x) => x.regle), ["balise"]);
    assert.deepEqual(controler({ "duel/index.tsx": "// biblio-ok: zone de dessin tactile\nconst a = <input />;\n" }), []);
  });

  it("refuse les classes de la bibliothèque et du reste du site, accepte celles du jeu", () => {
    const p = controler({
      "duel/tele-duel.css": ".du-zone { display: grid; } .du-zone--actif { opacity: 1; }",
      "duel/index.tsx": 'const a = (x: string) => <div className={`du-zone ${x === "oui" ? "du-zone--actif" : ""} du-${x}`}><p className="bp-bouton">a</p><p className="mj-gabarit sr-only">b</p></div>;\n',
    });
    assert.deepEqual(p.map((x) => x.regle), ["classe", "classe"]);
    assert.match(p[0]!.message, /<Bouton>/);
    assert.match(p[1]!.message, /mj-gabarit/);
    assert.deepEqual(controler({ "duel/a.css": ".bp-bouton { color: inherit; }" }).map((x) => x.regle), ["classe"]);
  });

  it("ne prend pas pour une classe le code écrit entre deux chaînes de classes(…)", () => {
    const zone = { "duel/a.css": ".du-zone { display: grid; } .du-zone--actif { opacity: 1; }" };
    assert.deepEqual(controler({ ...zone, "duel/index.tsx": 'const a = (actif: boolean) => <div className={classes("du-zone", actif && "du-zone--actif")} />;\n' }), []);
    assert.deepEqual(controler({ ...zone, "duel/index.tsx": 'const a = (actif: boolean) => <div className={classes("du-zone", actif && "du-absente")} />;\n' }).map((x) => x.regle), ["classe"]);
  });

  it("repère un composant refait sous un autre nom, sauf s’il s’appuie sur la bibliothèque", () => {
    const p = controler({ "duel/index.tsx": "function ChronoRouge() {\n  return <p>3</p>;\n}\n" });
    assert.deepEqual(p.map((x) => x.regle), ["copie"]);
    assert.match(p[0]!.message, /Minuteur/);
    assert.deepEqual(controler({ "duel/index.tsx": 'import { Minuteur } from "../../composants";\nfunction ChronoRouge() {\n  return <Minuteur finA={3} maintenant={Date.now} />;\n}\n' }), []);
  });

  it("repère les styles d’un composant recopiés sous d’autres noms", () => {
    const p = controler({ "duel/tele.css": lireComposant("panneau/panneau.css").replaceAll("bp-panneau", "du-boite") + lireComposant("ligne/ligne.css").replaceAll("bp-ligne", "du-rang") });
    assert.ok(p.some((x) => x.regle === "copie" && /composant Ligne/.test(x.message)), d.formater(p));
  });

  it("repère une fonction et des styles repris d’un autre mini-jeu", () => {
    const corps = "function Oiseau() {\n  const a = 1;\n  const b = a + 1;\n  const c = b + 1;\n  const e = c + 1;\n  const f = e + 1;\n  return f;\n}\n";
    const style = "{ display: grid; gap: 1px; margin: 2px; padding: 3px; width: 4px; }";
    const p = controler({ "aile/index.tsx": corps, "bec/index.tsx": corps.replace("Oiseau", "Volatile"), "aile/a.css": `.a ${style}`, "bec/b.css": `.b ${style}` });
    assert.deepEqual(p.map((x) => `${x.fichier.slice(0, 3)} ${x.regle}`), ["bec copie", "bec copie"]);
  });

  it("dans une page HTML, demande une classe de la bibliothèque sur les boutons", () => {
    assert.deepEqual(controler({ "duel/index.html": "<button>Go</button>" }).map((x) => x.regle), ["balise"]);
    assert.deepEqual(controler({ "duel/index.html": '<button class="bp-bouton">Go</button>' }), []);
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

it("l’essai et la vraie manche ne partagent jamais un écran : la clé d’une manche dit aussi si c’est l’essai", () => {
  // Les deux ont le même numéro : avec lui seul pour clé, l’épingle, le mème ou l’animation de l’essai passerait dans le vrai jeu.
  const ici = dirname(fileURLToPath(import.meta.url));
  const fautes = readdirSync(ici, { recursive: true, encoding: "utf8" })
    .filter((f) => f.endsWith(".tsx"))
    .flatMap((f) => [...readFileSync(join(ici, f), "utf8").matchAll(/key=\{v\.(?:manche|manche\.numero|pot|tour|passage)\}/g)].map((m) => `${f} : ${m[0]}`));
  assert.deepEqual(fautes, []);
});
