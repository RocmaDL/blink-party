import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Lecteur } from "./platines";

const { Platines, SILENCE } = (await import(new URL("./platines.ts", import.meta.url).href)) as typeof import("./platines");

/** Un lecteur de Safari : muet tant qu’aucun appui ne l’a lancé ou rechargé, lui. */
class FauxLecteur implements Lecteur {
  static appui = false;
  adresse: string | null = null;
  paused = true;
  permis = false;
  set src(v: string) { this.adresse = v; this.paused = true; }
  get src() { return this.adresse ?? ""; }
  getAttribute() { return this.adresse; }
  removeAttribute() { this.adresse = null; }
  load() { this.permis ||= FauxLecteur.appui; this.paused = true; }
  pause() { this.paused = true; }
  play() {
    this.permis ||= FauxLecteur.appui;
    if (!this.permis) return Promise.reject(new Error("NotAllowedError"));
    this.paused = false;
    return Promise.resolve();
  }
}

function salle(nombre = 2) {
  const lecteurs: FauxLecteur[] = [];
  const p = new Platines<FauxLecteur>(() => { const l = new FauxLecteur(); lecteurs.push(l); return l; }, nombre);
  const appuyer = async () => { FauxLecteur.appui = true; p.debloquer(); FauxLecteur.appui = false; await Promise.resolve(); await Promise.resolve(); };
  return { p, lecteurs, appuyer };
}

describe("platines : le son permis une fois l’est pour toute la partie", () => {
  it("sans appui, Safari refuse ; après un seul appui, chaque extrait suivant part tout seul", async () => {
    const { p, lecteurs, appuyer } = salle();
    await assert.rejects(p.prendre("/1").play());
    await appuyer();
    for (const url of ["/1", "/2", "/3", "/4"]) await p.prendre(url).play();
    assert.equal(lecteurs.length, 2);
  });

  it("l’appui ne laisse rien derrière lui, et ne coupe pas ce qui joue", async () => {
    const { p, lecteurs, appuyer } = salle();
    await appuyer();
    assert.ok(lecteurs.every((l) => l.adresse === null && l.paused));
    const joue = p.prendre("/1");
    await joue.play();
    await appuyer();
    assert.equal(joue.paused, false);
    assert.equal(joue.adresse, "/1");
  });

  it("un film demandé pendant le silence du déblocage garde la main", async () => {
    const { p, lecteurs } = salle(1);
    FauxLecteur.appui = true;
    p.debloquer();
    FauxLecteur.appui = false;
    assert.equal(lecteurs[0]!.adresse, SILENCE);
    const film = p.prendre("/film");
    await film.play();
    await new Promise((r) => setTimeout(r, 0));
    assert.deepEqual([film.adresse, film.paused], ["/film", false]);
  });

  it("préparer la suite ne touche jamais à l’extrait en cours, même s’il attend encore son heure", () => {
    const { p } = salle();
    const attend = p.prendre("/1");
    p.preparer("/2");
    p.preparer("/3");
    assert.equal(attend.adresse, "/1");
    assert.equal(p.prendre("/3").adresse, "/3");
    assert.equal(attend.adresse, "/1");
  });

  it("à la fin du mini-jeu tout se vide, et reste permis", async () => {
    const { p, lecteurs, appuyer } = salle();
    await appuyer();
    await p.prendre("/1").play();
    p.toutVider();
    assert.ok(lecteurs.every((l) => l.adresse === null && l.paused));
    await p.prendre("/2").play();
  });
});
