// Jeter un objet, préréglage « Compétition », retour au lobby, pot de « Compte juste » (resté secret).
import type { EtatPrive, IdObjet } from "@blink/shared";
import { describe, expect, it } from "vitest";
import { REGLAGES } from "../src/moteur/reglages.js";
import { avancerJusqua, avancerJusquaPhase, banc3, creerBanc, installer, jouerOrdrePassage } from "./aides.js";

const PLEIN: IdObjet[] = ["bouclier", "bouclier", "ancre"];

function prive(banc: ReturnType<typeof banc3>, id: string): EtatPrive {
  return [...(banc.rec.prives.get(id) ?? [])].at(-1) as EtatPrive;
}

describe("jeter un objet", () => {
  it("refusé hors Station et hors objet gratuit (pas d’esquive d’un vol)", () => {
    const banc = banc3();
    installer(banc, { j1: { inventaire: [...PLEIN] } });
    expect(() => banc.partie.agir("j1", { type: "jeter_objet", objet: "bouclier" })).toThrow(/Station/);
    expect(banc.partie.joueur("j1").inventaire).toEqual(PLEIN);
  });

  it("à la Station : libère une place, puis l’achat devient possible", () => {
    const banc = banc3();
    const p = banc.partie;
    installer(banc, { j1: { inventaire: [...PLEIN], pieces: 100 } });
    const j = p.joueur("j1");
    // Ouvre la fenêtre de Station pour j1 pendant son tour (j1 est le joueur actif).
    p.s.etape = "station";
    p.api.ouvrirStation("j1");
    p.s.station!.ouverte = true;
    p.s.station!.fenetreFinA = p.horloge.maintenant() + 8000;
    const objet = p.s.station!.offres[0]!.objet;
    expect(() => p.agir("j1", { type: "station_acheter", objet })).toThrow(/plein/i);
    p.agir("j1", { type: "jeter_objet", objet: "ancre" });
    expect(j.inventaire).toEqual(["bouclier", "bouclier"]);
    p.agir("j1", { type: "station_acheter", objet });
    // Seul présent : la Station se ferme et règle l’achat tout de suite.
    expect(j.inventaire).toEqual(["bouclier", "bouclier", objet]);
    expect(() => p.agir("j1", { type: "jeter_objet", objet: "ancre" })).toThrow();
  });

  describe("objet gratuit avec inventaire plein", () => {
    function versRecompenses() {
      const banc = banc3();
      for (const id of ["j1", "j2", "j3"]) installer(banc, { [id]: { inventaire: [...PLEIN] } });
      avancerJusquaPhase(banc, "recompenses");
      return banc;
    }

    it("propose l’objet, signale l’inventaire plein et ne donne pas de pièces d’office", () => {
      const banc = versRecompenses();
      const r = banc.partie.s.recompenses!;
      expect(r.gagnant).not.toBeNull();
      expect(r.inventairePlein).toBe(true);
      const a = prive(banc, r.gagnant!).actionAttendue;
      expect(a).toMatchObject({ type: "objet_gratuit", inventairePlein: true });
      expect(() => banc.partie.agir(r.gagnant!, { type: "choisir_objet_gratuit", objet: r.propositions[0]! })).toThrow(/plein/);
    });

    it("choisir en jetant un objet", () => {
      const banc = versRecompenses();
      const r = banc.partie.s.recompenses!;
      const g = banc.partie.joueur(r.gagnant!);
      banc.partie.agir(g.id, { type: "choisir_objet_gratuit", objet: r.propositions[1]!, jeter: "ancre" });
      expect(g.inventaire).toHaveLength(3);
      expect(g.inventaire).not.toContain("ancre");
      expect(g.inventaire).toContain(r.propositions[1]);
    });

    it("jeter_objet puis choisir", () => {
      const banc = versRecompenses();
      const r = banc.partie.s.recompenses!;
      const g = banc.partie.joueur(r.gagnant!);
      banc.partie.agir(g.id, { type: "jeter_objet", objet: "bouclier" });
      banc.partie.agir(g.id, { type: "choisir_objet_gratuit", objet: r.propositions[0]! });
      expect(g.inventaire).toHaveLength(3);
    });

    it("refuser : +3 pièces, inventaire inchangé ; sans réponse : même consolation", () => {
      const banc = versRecompenses();
      const g = banc.partie.joueur(banc.partie.s.recompenses!.gagnant!);
      const avant = g.pieces;
      banc.partie.agir(g.id, { type: "refuser_objet_gratuit" });
      expect(g.pieces).toBe(avant + REGLAGES.cases.cadeau_pieces_si_plein);
      expect(g.inventaire).toEqual(PLEIN);

      const b2 = versRecompenses();
      const g2 = b2.partie.joueur(b2.partie.s.recompenses!.gagnant!);
      const avant2 = g2.pieces;
      avancerJusqua(b2, () => b2.partie.s.phase !== "recompenses");
      expect(g2.pieces).toBe(avant2 + REGLAGES.cases.cadeau_pieces_si_plein);
    });

    it("inventaire non plein : comportement inchangé (pas de drapeau)", () => {
      const banc = banc3();
      avancerJusquaPhase(banc, "recompenses");
      const r = banc.partie.s.recompenses!;
      expect(r.inventairePlein).toBeUndefined();
      expect(prive(banc, r.gagnant!).actionAttendue).toEqual({ type: "objet_gratuit", propositions: r.propositions });
    });
  });
});

describe("préréglage Compétition", () => {
  it("« Fête » par défaut ; seul le Capitaine change, et seulement au lobby", () => {
    const banc = creerBanc({ humains: 3, partie: { botsActifs: false } });
    const p = banc.partie;
    expect(p.s.preset).toBe("fete");
    expect(() => p.definirPreset("j2", "competition")).toThrow(/Capitaine/);
    expect(() => p.definirPreset(banc.capitaine, "n_importe_quoi")).toThrow(/Compétition/);
    p.definirPreset(banc.capitaine, "competition");
    expect(banc.rec.etats.at(-1)?.reglages.preset).toBe("competition");
    p.lancer(banc.capitaine);
    expect(() => p.definirPreset(banc.capitaine, "fete")).toThrow(/déjà commencé/);
  });

  it("coupe le rattrapage malgré l’écart de Blinks, et tire l’ordre de priorité", () => {
    const fete = banc3();
    installer(fete, { j1: { blinks: 2 }, j2: { blinks: 1 }, j3: { blinks: 0 } });
    avancerJusqua(fete, () => fete.partie.s.tour === 2 && fete.partie.s.phase === "annonce_tour");
    expect(fete.partie.s.rattrapageActif).toBe(true);
    expect(fete.partie.s.ordrePriorite[0]).toBe("j3"); // le dernier d’abord

    const comp = creerBanc({ humains: 3, graine: 99, partie: { botsActifs: false } });
    comp.partie.definirPreset(comp.capitaine, "competition");
    comp.partie.lancer(comp.capitaine);
    jouerOrdrePassage(comp);
    avancerJusquaPhase(comp, "tour_joueur");
    installer(comp, { j1: { blinks: 2 }, j2: { blinks: 1 }, j3: { blinks: 0 } });
    avancerJusqua(comp, () => comp.partie.s.tour === 2 && comp.partie.s.phase === "annonce_tour");
    expect(comp.partie.s.rattrapageActif).toBe(false);
    expect(comp.partie.s.enRattrapage).toEqual([]);
    const t = comp.partie.s.tirage;
    const attendu = ["j1", "j2", "j3"].sort((a, b) => t[a]! - t[b]!);
    expect(comp.partie.s.ordrePriorite).toEqual(attendu);
  });

  it("un instantané ancien sans préréglage reprend en « Fête »", () => {
    const banc = banc3();
    const copie = JSON.parse(JSON.stringify(banc.partie.s)) as Record<string, unknown>;
    delete copie["preset"];
    const { Partie } = require_partie();
    const p = Partie.restaurer({ code: "ABCD", horloge: banc.horloge, botsActifs: false }, copie as never);
    expect(p.s.preset).toBe("fete");
    p.arreter();
  });
});

describe("retour au lobby", () => {
  it("depuis le podium : mêmes joueurs et bots, réglages conservés, relance possible", () => {
    const banc = creerBanc({ humains: 1, bots: 2, graine: 7 });
    const p = banc.partie;
    p.definirDuree(banc.capitaine, 60);
    p.definirPreset(banc.capitaine, "competition");
    p.lancer(banc.capitaine);
    expect(() => p.retourLobby(banc.capitaine)).toThrow(/pas terminée/);
    avancerJusquaPhase(banc, "podium");
    expect(() => p.retourLobby("j2")).toThrow(/Capitaine/);
    const ids = p.s.joueurs.map((j) => j.id);
    const ancienneId = p.s.partieId;
    p.retourLobby(banc.capitaine);
    expect(p.s.phase).toBe("lobby");
    expect(p.s.partieId).not.toBe(ancienneId);
    expect(p.s.joueurs.map((j) => j.id)).toEqual(ids);
    expect(p.s.preset).toBe("competition");
    expect(p.s.dureeMinutes).toBe(60);
    // Changement de réglages puis relance.
    p.definirDuree(banc.capitaine, 90);
    p.definirPreset(banc.capitaine, "fete");
    p.retirerBot(banc.capitaine);
    p.ajouterBot(banc.capitaine);
    p.lancer(banc.capitaine);
    expect(p.s.phase).toBe("ordre_passage");
    expect(p.s.dureeMinutes).toBe(90);
    expect(p.s.preset).toBe("fete");
  });
});

describe("durée de la partie", () => {
  it("90 minutes par défaut ; 60, 90 et 120 au choix, 30 refusé", () => {
    const { partie: p, capitaine } = creerBanc({ humains: 3 });
    expect(p.s.dureeMinutes).toBe(90);
    for (const minutes of [60, 90, 120]) {
      p.definirDuree(capitaine, minutes);
      expect(p.s.dureeMinutes).toBe(minutes);
    }
    expect(() => p.definirDuree(capitaine, 30)).toThrow("Choisis 60, 90 ou 120 minutes.");
    expect(p.s.dureeMinutes).toBe(120);
  });
});

describe("Compte juste : le pot reste secret", () => {
  it("aucune vue pendant le jeu ne contient le bon nombre", async () => {
    const avant = process.env["BLINK_MINI_JEU"];
    process.env["BLINK_MINI_JEU"] = "compte-juste"; // le registre compte plusieurs jeux : on impose celui-ci
    const banc = banc3();
    avancerJusqua(banc, () => banc.partie.s.phase === "mini_jeu" && banc.partie.s.sousPhase === "jeu");
    if (avant === undefined) delete process.env["BLINK_MINI_JEU"];
    else process.env["BLINK_MINI_JEU"] = avant;
    const vuesJeu = banc.rec.vues.filter((v) => ["montre", "saisie"].includes((v.vue as { etape: string }).etape));
    expect(vuesJeu.length).toBeGreaterThan(0);
    for (const v of vuesJeu) expect(Object.keys(v.vue as object)).not.toContain("bonNombre");
    avancerJusqua(banc, () => banc.rec.vues.some((v) => (v.vue as { etape: string }).etape === "revelation"));
    expect(banc.rec.vues.some((v) => "bonNombre" in (v.vue as object))).toBe(true);
  });
});

import { Partie } from "../src/moteur/partie.js";
function require_partie() {
  return { Partie };
}
