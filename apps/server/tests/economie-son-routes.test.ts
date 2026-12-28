// Lot P1-table : économie à 0 pièce (Station), son de la télé commandé par le Capitaine, libellés de route lisibles.
import { describe, expect, it } from "vitest";
import { PLATEAU_POTAGER_SATURNE } from "@blink/shared";
import { libelleChemin } from "../src/moteur/route-moteur.js";
import { GraphePlateau } from "../src/moteur/plateau.js";
import { REGLAGES } from "../src/moteur/reglages.js";
import { avancerJusquaEtape, banc3, creerBanc, entrerALaHalte, evenementsDe, installer, lancerDeImpose } from "./aides.js";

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

  it("un joueur qui peut acheter voit toujours la fenêtre, s’il entre", () => {
    const banc = versStation(30);
    entrerALaHalte(banc);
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
    expect(l).toBe("Détour · vers le Potager · 4 cases · passe par le Blink · passe par la Serre");
  });

  it("à un embranchement, le nom de la route est celui de la flèche à la télé, et rien ne se répète", () => {
    expect(libelleChemin(g, ["B1a", "B1b"], "P30", "P02")).toBe("Vers la Serre · 2 cases · passe par la Serre");
    expect(libelleChemin(g, ["P03", "P04"], "P30", "P02")).toBe("Route principale · vers le Potager · 2 cases");
    expect(libelleChemin(g, ["CE1", "CE2"], "P30", "C0")).toBe("Vers l’Observatoire · 2 cases");
    expect(libelleChemin(g, ["CO1"], "P30", "C0", 5)).toBe("Tourner le Tournesol · vers le Verger · 1 case");
    expect(libelleChemin(g, ["CV1", "CV2", "C0"], "P30", "P25")).toMatch(/ · finit sur la Citerne$/);
  });

  it("chaque sortie d’embranchement du plateau a un nom, dans les deux sens, et tient sur un téléphone", () => {
    const toutes = new Set([1, 2, 3]);
    const noms = PLATEAU_POTAGER_SATURNE.nomsRoutes ?? {};
    const attendues = new Set<string>();
    for (const id of g.ids) for (const sens of ["avant", "arriere"] as const) {
      const sorties = g.suivantsOuverts(id, sens, toutes);
      if (sorties.length > 1) for (const s of sorties) attendues.add(`${id}>${s}`);
    }
    expect([...attendues].filter((c) => !noms[c])).toEqual([]);
    for (const nom of Object.values(noms)) expect(nom.length).toBeLessThanOrEqual(24);
  });

  it("navette, singulier pour une case", () => {
    expect(libelleChemin(g, ["P24", "P25"], "P11", "P03")).toBe("Navette vers le Port · 2 cases");
    // La même suite de cases, prise à pied depuis P23, n’est pas un vol.
    expect(libelleChemin(g, ["P24", "P25"], "P11", "P23")).toBe("Route principale · vers le Port · 2 cases");
    expect(libelleChemin(g, ["P04"], "P30")).toMatch(/ · 1 case$/);
  });
});
