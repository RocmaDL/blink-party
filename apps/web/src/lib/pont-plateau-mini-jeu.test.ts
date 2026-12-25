// Un mini-jeu joué par le plateau : `miniJeu` vers Godot, `miniJeuPret` en retour, et l’iframe rechargée au milieu.
import assert from "node:assert/strict";
import { describe, it } from "node:test";

const { creerPontPlateau } = (await import(new URL("./pont-plateau.ts", import.meta.url).href)) as typeof import("./pont-plateau");
const ID = "roulette-a-tartes";
const pret = { type: "pret", version: 1, donnees: {} };

function monde() {
  const recus: { type: string; donnees: unknown }[] = [];
  const contentWindow = { postMessage: (m: { type: string; donnees: unknown }) => recus.push({ type: m.type, donnees: m.donnees }) };
  const ecouteurs = new Set<(e: MessageEvent) => void>();
  const fenetre = {
    addEventListener: (_t: "message", cb: (e: MessageEvent) => void) => void ecouteurs.add(cb),
    removeEventListener: (_t: "message", cb: (e: MessageEvent) => void) => void ecouteurs.delete(cb),
  };
  const pont = creerPontPlateau({ contentWindow } as unknown as HTMLIFrameElement, { fenetre, origine: "http://localhost:3000" });
  const godot = (data: unknown) => ecouteurs.forEach((cb) => cb({ source: contentWindow, data, origin: "http://localhost:3000" } as unknown as MessageEvent));
  const jeux = () => recus.filter((r) => r.type === "miniJeu").map((r) => r.donnees);
  return { pont, godot, jeux };
}
let heure = 1000;
const envoi = (vue: unknown, pause = false) => ({ id: ID, vue, pause, maintenant: () => heure });

describe("pont du plateau : un mini-jeu", () => {
  it("avant « pret », rien ne part ; ensuite, la dernière vue avec l’heure du moment", () => {
    const m = monde();
    heure = 1000;
    m.pont.envoyerMiniJeu(envoi("a"));
    m.pont.envoyerMiniJeu(envoi("b"));
    assert.deepEqual(m.jeux(), []);
    heure = 7000;
    m.godot(pret);
    assert.deepEqual(m.jeux(), [{ id: ID, vue: "b", pause: false, maintenant: 7000 }]);
  });

  it("iframe rechargée : la scène n’est plus prête, et la vue repart", () => {
    const m = monde();
    const pretes: (string | null)[] = [];
    m.pont.surMiniJeuPret((id) => pretes.push(id));
    m.godot(pret);
    m.pont.envoyerMiniJeu(envoi("a"));
    m.godot({ type: "miniJeuPret", version: 1, donnees: { id: ID } });
    m.godot(pret);
    assert.deepEqual(pretes, [null, ID, null]);
    assert.equal(m.jeux().length, 2);
  });

  it("fin : un seul { id: null }, et un accusé en retard ne compte plus", () => {
    const m = monde();
    const pretes: (string | null)[] = [];
    m.godot(pret);
    m.pont.surMiniJeuPret((id) => pretes.push(id));
    m.pont.envoyerMiniJeu(null);
    assert.deepEqual(m.jeux(), []);
    m.pont.envoyerMiniJeu(envoi("a"));
    m.pont.envoyerMiniJeu(null);
    m.pont.envoyerMiniJeu(null);
    assert.deepEqual(m.jeux().slice(1), [{ id: null }]);
    m.godot({ type: "miniJeuPret", version: 1, donnees: { id: ID } });
    assert.deepEqual(pretes, [null, null]);
  });
});
