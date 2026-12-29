import assert from "node:assert/strict";
import { describe, it, type TestContext } from "node:test";
import type { EtatPublic, Evenement } from "@blink/shared";

// Importé dynamiquement : Node exige l’extension .ts, pas TypeScript du projet.
const { creerPontPlateau } = (await import(new URL("./pont-plateau.ts", import.meta.url).href)) as typeof import("./pont-plateau");

type Ecouteur = (e: MessageEvent) => void;

function monde() {
  const recus: { type: string; version: number; donnees: unknown }[] = [];
  const contentWindow = { postMessage: (m: { type: string; version: number; donnees: unknown }) => recus.push(m) };
  const iframe = { contentWindow } as unknown as HTMLIFrameElement;
  const ecouteurs = new Set<Ecouteur>();
  const fenetre = {
    addEventListener: (_t: "message", cb: Ecouteur) => void ecouteurs.add(cb),
    removeEventListener: (_t: "message", cb: Ecouteur) => void ecouteurs.delete(cb),
  };
  const emettre = (source: unknown, data: unknown, origin = "http://localhost:3000") =>
    ecouteurs.forEach((cb) => cb({ source, data, origin } as unknown as MessageEvent));
  const pont = creerPontPlateau(iframe, { fenetre, origine: "http://localhost:3000" });
  return { pont, recus, contentWindow, emettre, ecouteurs };
}

const etat = { phase: "tour_joueur", tour: 1 } as unknown as EtatPublic;
const evt = (id: string): Evenement => ({ id, tour: 1, type: "message", texte: id }) as Evenement;
const pret = { type: "pret", version: 1, donnees: {} };

/** Montre du navigateur, avancée à la main. */
function montre(t: TestContext) {
  let ms = 1000;
  t.mock.method(performance, "now", () => ms);
  return { avancer: (de: number) => void (ms += de) };
}
const heures = (recus: { type: string; donnees: unknown }[]) => recus.filter((r) => r.type === "etat").map((r) => (r.donnees as EtatPublic).maintenantServeur);

describe("pont du plateau", () => {
  it("pret_tardif : l’état gardé part avec l’heure de son envoi, pas celle de sa réception", (t) => {
    const m = monde();
    const temps = montre(t);
    m.pont.envoyerEtat({ ...etat, maintenantServeur: 50_000 });
    temps.avancer(6000); // Godot se charge
    m.emettre(m.contentWindow, pret);
    temps.avancer(2000); // puis l’iframe se recharge
    m.emettre(m.contentWindow, pret);
    assert.deepEqual(heures(m.recus), [56_000, 58_000]);
  });

  it("pret_tardif_en_pause : l’heure du jeu est figée, rien ne s’ajoute", (t) => {
    const m = monde();
    const temps = montre(t);
    m.pont.envoyerEtat({ ...etat, maintenantServeur: 50_000, pause: {} } as unknown as EtatPublic);
    temps.avancer(6000);
    m.emettre(m.contentWindow, pret);
    assert.deepEqual(heures(m.recus), [50_000]);
  });

  it("rejoue_apres_pret : etat puis les deux lots, dans l’ordre", () => {
    const m = monde();
    m.pont.envoyerEvenements([evt("e1")]);
    m.pont.envoyerEtat(etat);
    m.pont.envoyerEvenements([evt("e2"), evt("e3")]);
    assert.equal(m.recus.length, 0);
    m.emettre(m.contentWindow, pret);
    assert.deepEqual(
      m.recus.map((r) => r.type),
      ["etat", "evenements", "evenements"],
    );
    assert.deepEqual((m.recus[1]!.donnees as Evenement[]).map((e) => e.id), ["e1"]);
    assert.deepEqual((m.recus[2]!.donnees as Evenement[]).map((e) => e.id), ["e2", "e3"]);
    assert.ok(m.recus.every((r) => r.version === 1));
    assert.ok(m.pont.estPret());
  });

  it("voix : prévient au début et à la fin, une seule fois, et de nouveau si le plateau se recharge en pleine phrase", () => {
    const m = monde();
    const voix = () => m.recus.filter((r) => r.type === "voix").map((r) => (r.donnees as { active: boolean }).active);
    m.pont.envoyerVoix(true);
    assert.deepEqual(voix(), []);
    m.emettre(m.contentWindow, pret);
    m.pont.envoyerVoix(true);
    assert.deepEqual(voix(), [true]);
    m.emettre(m.contentWindow, pret);
    m.pont.envoyerVoix(false);
    m.emettre(m.contentWindow, pret);
    assert.deepEqual(voix(), [true, true, false]);
  });

  it("joue : Godot dit quels événements il commence à montrer ; un message abîmé ne casse rien", () => {
    const m = monde();
    const vus: string[][] = [];
    m.pont.surJoue((ids) => vus.push(ids));
    m.emettre(m.contentWindow, { type: "joue", version: 1, donnees: { ids: ["e1", 3, "e2"] } });
    m.emettre(m.contentWindow, { type: "joue", version: 1, donnees: null });
    assert.deepEqual(vus, [["e1", "e2"], []]);
  });

  it("envoie_tout_de_suite_une_fois_pret", () => {
    const m = monde();
    m.emettre(m.contentWindow, pret);
    m.pont.envoyerEvenements([evt("e1")]);
    assert.equal(m.recus.length, 1);
  });

  it("ignore_autres_origines : fenêtre ou origine différente", () => {
    const m = monde();
    m.emettre({}, pret);
    assert.equal(m.pont.estPret(), false);
    m.emettre(m.contentWindow, pret, "https://autre.example");
    assert.equal(m.pont.estPret(), false);
    let appels = 0;
    m.pont.surFini(() => appels++);
    m.emettre({}, { type: "fini", version: 1, donnees: { ids: ["e1"] } });
    assert.equal(appels, 0);
  });

  it("fini_transmis : les ids arrivent au rappel", () => {
    const m = monde();
    const vus: string[][] = [];
    const stop = m.pont.surFini((ids) => vus.push(ids));
    m.emettre(m.contentWindow, { type: "fini", version: 1, donnees: { ids: ["e1"] } });
    assert.deepEqual(vus, [["e1"]]);
    m.emettre(m.contentWindow, JSON.stringify({ type: "fini", version: 1, donnees: { ids: ["e2", 3] } }));
    assert.deepEqual(vus, [["e1"], ["e2"]]);
    stop();
    m.emettre(m.contentWindow, { type: "fini", version: 1, donnees: { ids: ["e3"] } });
    assert.equal(vus.length, 2);
  });

  it("ignore_mauvaise_version_et_types_inconnus", () => {
    const m = monde();
    m.emettre(m.contentWindow, { type: "pret", version: 2, donnees: {} });
    assert.equal(m.pont.estPret(), false);
    m.emettre(m.contentWindow, { type: "truc", version: 1, donnees: {} });
    assert.equal(m.recus.length, 0);
  });

  it("nouveau_pret_renvoie_etat_sans_rejouer_les_evenements", () => {
    const m = monde();
    m.pont.envoyerEtat(etat);
    m.pont.envoyerEvenements([evt("e1")]);
    m.emettre(m.contentWindow, pret);
    m.recus.length = 0;
    m.emettre(m.contentWindow, pret);
    assert.deepEqual(m.recus.map((r) => r.type), ["etat"]);
  });

  it("detruire_retire_l_ecouteur", () => {
    const m = monde();
    m.pont.detruire();
    assert.equal(m.ecouteurs.size, 0);
  });

  it("chargement : la progression arrive bornée à 0..1, le reste est ignoré", () => {
    const m = monde();
    const vus: number[] = [];
    m.pont.surChargement((p) => vus.push(p));
    m.emettre(m.contentWindow, { type: "chargement", version: 1, donnees: { progression: 0.4 } });
    m.emettre(m.contentWindow, JSON.stringify({ type: "chargement", version: 1, donnees: { progression: 7 } }));
    m.emettre(m.contentWindow, { type: "chargement", version: 1, donnees: { progression: "x" } });
    m.emettre(m.contentWindow, { type: "chargement", version: 1, donnees: null });
    m.emettre({}, { type: "chargement", version: 1, donnees: { progression: 0.9 } });
    assert.deepEqual(vus, [0.4, 1]);
  });

  it("type_inconnu : ignoré sans erreur", () => {
    const m = monde();
    assert.doesNotThrow(() => m.emettre(m.contentWindow, { type: "inconnu", version: 1, donnees: {} }));
  });
});
