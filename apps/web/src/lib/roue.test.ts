import assert from "node:assert/strict";
import { describe, it } from "node:test";

const importer = (chemin: string) => import(new URL(chemin, import.meta.url).href);
await importer("../composants/outils/charger-tsx.mjs");
const m = (await importer("./roue.ts")) as typeof import("./roue");
const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
// Les exemples de la documentation se chargent par `require`, que Node refuse ici : on les écarte, comme en production.
Object.assign(process.env, { NODE_ENV: "production" });
const { TransitionClin } = (await importer("../tele/MiniJeuTele.tsx")) as typeof import("../tele/MiniJeuTele");

describe("roue des mini-jeux", () => {
  it("s’arrête avec le jeu tiré en haut, après plusieurs tours", () => {
    for (let n = 2; n <= 12; n++) {
      for (let i = 0; i < n; i++) {
        const angle = m.angleArret(i, n);
        assert.ok(angle >= 3 * 360, `au moins trois tours : ${angle}`);
        assert.equal(Math.round(angle + (i * 360) / n) % 360, 0, `jeu ${i} sur ${n}`);
      }
    }
  });

  it("tourne pendant ce qui reste avant l’heure d’arrêt", () => {
    assert.equal(m.dureeRotationMs(10_000, 10_500 - m.ROTATION_MS), m.ROTATION_MS - 500);
    assert.equal(m.dureeRotationMs(10_000, 10_000 - m.ROTATION_MS - 300), m.ROTATION_MS);
  });

  it("montre tout de suite le résultat à une télé arrivée en cours de route, ou quand rien ne doit tourner", () => {
    assert.equal(m.dureeRotationMs(10_000, 8_000), 0, "rechargée pendant la rotation");
    assert.equal(m.dureeRotationMs(10_000, 12_000), 0, "rechargée après l’arrêt");
    assert.equal(m.dureeRotationMs(null, 0), 0, "le serveur ne demande pas de rotation");
  });

  const TOUS = Array.from({ length: 11 }, (_, k) => k + 2).flatMap((n) => Array.from({ length: n }, (_, i) => [i, n] as const));

  it("part de zéro, prend son élan à reculons et finit pile sur le jeu tiré", () => {
    for (const [i, n] of TOUS) {
      assert.equal(m.angleRoue(0, i, n), 0);
      assert.ok(m.angleRoue(0.06, i, n) < 0, "elle recule d’abord");
      assert.equal(m.angleRoue(1, i, n), m.angleArret(i, n));
    }
  });

  it("ne saute jamais d’une image à l’autre, et ne repart pas en arrière avant d’être tombée dans le quartier", () => {
    for (const [i, n] of TOUS) {
      let avant = 0;
      for (let k = 1; k <= 270; k++) {
        const u = k / 270, angle = m.angleRoue(u, i, n);
        assert.ok(Math.abs(angle - avant) < 32, `${i}/${n} à ${u.toFixed(2)} : ${(angle - avant).toFixed(1)}°`);
        if (u > 0.08 && u <= m.LACHE) assert.ok(angle >= avant - 1e-9, `${i}/${n} recule à ${u.toFixed(2)}`);
        avant = angle;
      }
    }
  });

  it("le suspense : le dernier clou reste sous le bec, et le jeu d’avant est encore en haut", () => {
    for (const [i, n] of TOUS) {
      const cran = m.clousPasses(m.angleArret(i, n), n);
      for (const u of [m.BUTE, (m.BUTE + m.LACHE) / 2 - 0.01]) {
        assert.ok(Math.abs(m.ecartClou(m.angleRoue(u, i, n), n)) <= m.CONTACT + 1e-6, `${i}/${n}`);
        assert.equal(m.clousPasses(m.angleRoue(u, i, n), n), cran - 1);
      }
      assert.equal(m.clousPasses(m.angleRoue(m.LACHE, i, n), n), cran, "le clou est passé quand le bec lâche");
      for (let u = m.LACHE; u <= 1; u += 0.005) assert.equal(m.clousPasses(m.angleRoue(u, i, n), n), cran, "elle ne quitte plus le quartier");
    }
  });

  it("la caméra ne s’approche que pendant le ralenti, et finit avant que la roue bascule", () => {
    assert.equal(m.approche(0.4), 0);
    assert.equal(m.approche(m.LACHE), 1);
  });
});

describe("écran de la transition", () => {
  const rendre = async (choix: string[]) => {
    const etat = {
      phase: "transition_mini_jeu",
      joueurs: [],
      numeroClin: 1,
      roueMiniJeu: { choix: choix.map((c) => ({ id: c, nom: c.toUpperCase() })), tireId: choix[0]!, arretA: null },
    } as unknown as Parameters<typeof TransitionClin>[0]["etat"];
    return renderToStaticMarkup(createElement(TransitionClin, { etat, maintenant: () => 0 }));
  };

  it("montre tous les mini-jeux, y compris un nouveau, et désigne le tiré", async () => {
    const html = await rendre(["a", "b", "nouveau"]);
    for (const nom of ["A", "B", "NOUVEAU"]) assert.ok(html.includes(`>${nom}<`), nom);
    assert.ok(html.includes("roue--posee"), "rien à faire tourner : le résultat tout de suite");
    assert.match(html, /aria-current="true"><div class="roue__contenu"><span class="roue__nom">A</);
  });

  it("avec un seul mini-jeu possible, pas de roue : juste son nom", async () => {
    const html = await rendre(["a"]);
    assert.ok(!html.includes("roue"));
    assert.ok(html.includes(">A</h1>"));
  });
});
