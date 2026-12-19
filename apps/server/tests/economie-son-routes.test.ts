// Lot P1-table : économie à 0 pièce (Station), son de la télé commandé par le Capitaine, libellés de route lisibles.
import { describe, expect, it } from "vitest";
import { PLATEAU_POTAGER_SATURNE } from "@blink/shared";
import { libelleChemin } from "../src/moteur/route-moteur.js";
import { GraphePlateau } from "../src/moteur/plateau.js";
import { REGLAGES } from "../src/moteur/reglages.js";
import { avancerJusquaEtape, banc3, creerBanc, evenementsDe, installer, lancerDeImpose } from "./aides.js";

function versStation(pieces: number) {
  const banc = banc3();
  banc.partie.s.caseBlink = "A1";
  installer(banc, { j1: { position: "A2", pieces } });
  lancerDeImpose(banc, 6);
  avancerJusquaEtape(banc, "route", "j1");
  banc.partie.agir("j1", { type: "choisir_route", direction: "A4" });
  return banc;
}

describe("économie : 0 pièce au départ", () => {
  it("les joueurs commencent à 0 pièce", () => {
    expect(REGLAGES.pieces_depart).toBe(0);
    expect(creerBanc({ humains: 2 }).partie.s.joueurs.every((j) => j.pieces === 0)).toBe(true);
  });

  it("un joueur à 0 pièce ne bloque pas la Station : pas de fenêtre, message, le tour continue", () => {
    const banc = versStation(0);
    const t0 = banc.horloge.maintenant();
    let ouverte = false;
    for (let i = 0; i < 400 && banc.partie.s.joueurActifId === "j1"; i++) {
      banc.horloge.avancer(50);
      if (banc.partie.s.station?.ouverte) ouverte = true;
    }
    expect(ouverte).toBe(false);
    expect(banc.partie.s.joueurActifId).not.toBe("j1");
    expect(banc.horloge.maintenant() - t0).toBeLessThan(8000);
    expect(evenementsDe(banc, "message").some((e) => e.texte === "Rien à ta portée pour l’instant.")).toBe(true);
  });

  it("un joueur qui peut acheter voit toujours la fenêtre", () => {
    const banc = versStation(30);
    avancerJusquaEtape(banc, "station", "j1");
    expect(banc.partie.s.station?.ouverte).toBe(true);
    expect(evenementsDe(banc, "message").some((e) => e.texte === "Rien à ta portée pour l’instant.")).toBe(false);
  });

  it("un bot à 0 pièce passe la Station sans attendre la fenêtre", () => {
    const banc = creerBanc({ humains: 1, bots: 2, graine: 7 });
    banc.partie.lancer(banc.capitaine);
    let ouvertePourBot = false;
    for (let i = 0; i < 20000 && banc.partie.s.phase !== "mini_jeu" && banc.partie.s.phase !== "podium"; i++) {
      banc.horloge.avancer(250);
      const actif = banc.partie.s.joueurActifId ? banc.partie.joueur(banc.partie.s.joueurActifId) : null;
      if (actif?.estBot && actif.pieces === 0 && banc.partie.s.station?.ouverte) ouvertePourBot = true;
      if (banc.partie.s.phase === "ordre_passage") for (const id of [...banc.partie.s.ordreAttendus]) banc.partie.agir(id, { type: "lancer_de" });
    }
    expect(ouvertePourBot).toBe(false);
  });
});

describe("son de la télé", () => {
  it("le Capitaine le coupe puis le rétablit en lobby, la valeur est publique", () => {
    const banc = creerBanc({ humains: 2 });
    expect(banc.rec.etats.at(-1)?.reglages.sonTele ?? true).toBe(true);
    banc.partie.definirSonTele(banc.capitaine, false);
    expect(banc.rec.etats.at(-1)?.reglages.sonTele).toBe(false);
    banc.partie.definirSonTele(banc.capitaine, true);
    expect(banc.rec.etats.at(-1)?.reglages.sonTele).toBe(true);
  });

  it("refusé à un joueur qui n’est pas Capitaine", () => {
    const banc = creerBanc({ humains: 2 });
    const autre = banc.partie.s.joueurs.find((j) => j.id !== banc.capitaine && !j.estBot)?.id as string;
    expect(() => banc.partie.definirSonTele(autre, false)).toThrow();
    expect(banc.partie.s.sonTele).not.toBe(false);
  });

  it("refuse une valeur qui n’est pas booléenne", () => {
    const banc = creerBanc({ humains: 2 });
    expect(() => banc.partie.definirSonTele(banc.capitaine, "non")).toThrow();
    expect(() => banc.partie.definirSonTele(banc.capitaine, 0)).toThrow();
  });

  it("accepté en cours de partie", () => {
    const banc = banc3();
    expect(banc.partie.s.phase).toBe("tour_joueur");
    banc.partie.definirSonTele(banc.capitaine, false);
    expect(banc.rec.etats.at(-1)?.reglages.sonTele).toBe(false);
  });
});

describe("libellés de route", () => {
  const g = new GraphePlateau(PLATEAU_POTAGER_SATURNE);
  const quartierDe = (id: string) => PLATEAU_POTAGER_SATURNE.cases.find((c) => c.id === id)?.quartier;

  it("aucun identifiant de case n’apparaît", () => {
    const l = libelleChemin(g, ["P04", "P05", "P06"], "P30");
    expect(l).not.toMatch(/P\d\d|[BN]\d[a-z]/);
  });

  it("route principale : nature, quartier, nombre de cases", () => {
    const q = quartierDe("P06");
    const nom = { potager: "le Potager", observatoire: "l’Observatoire", port: "le Port", verger: "le Verger" }[q as string];
    expect(libelleChemin(g, ["P04", "P05", "P06"], "P30")).toBe(`Route principale · vers ${nom} · 3 cases`);
  });

  it("détour : distingué de l’anneau principal, avec la mention du Blink", () => {
    const l = libelleChemin(g, ["B1a", "B1b", "B1c", "B1d"], "B1c");
    expect(l.startsWith("Détour · vers ")).toBe(true);
    expect(l.endsWith("4 cases · passe par le Blink")).toBe(true);
  });

  it("navette numérotée, singulier pour une case", () => {
    expect(libelleChemin(g, ["N2a", "N2b"], "P30").startsWith("Navette 2 · vers ")).toBe(true);
    expect(libelleChemin(g, ["P04"], "P30")).toMatch(/ · 1 case$/);
  });
});
