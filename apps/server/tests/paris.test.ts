// Paris sur le dé des autres (docs/superpowers/specs/2026-12-23-paris-sur-le-de.md).
import { PLATEAU_POTAGER_SATURNE, dureeMs, gainPari, pariGagnant, tourNouveaute, type ChoixPari, type Evenement } from "@blink/shared";
import { describe, expect, it } from "vitest";
import { jouerDefaut } from "../src/moteur/attente-moteur.js";
import { HorlogeSimulee } from "../src/moteur/horloge.js";
import { NOTIONS } from "../src/moteur/notions.js";
import { Partie } from "../src/moteur/partie.js";
import { GraphePlateau } from "../src/moteur/plateau.js";
import { REGLAGES } from "../src/moteur/reglages.js";
import type { EtatMoteur } from "../src/moteur/types.js";
import { mettreEnPause, reprendre } from "../src/moteur/secours.js";
import { parserAction } from "../src/moteur/actions.js";
import { decrireEvenement } from "../src/secours/journal.js";
import { avancerJusqua, avancerJusquaEtape, avancerJusquaTour, banc3, installer, sansEvenements, type Banc } from "./aides.js";

const AVEC_PARIS = { ...sansEvenements(), paris: REGLAGES.paris, evolution: REGLAGES.evolution };
const MIN = dureeMs("paris_min");

/** j1 est au choix de son dé, j2 et j3 peuvent parier. Potager de Saturne : la Citerne existe. */
function bancParis(options: { humains?: number; notions?: boolean } = {}): Banc {
  const banc = banc3({ ...options, partie: { plateau: new GraphePlateau(PLATEAU_POTAGER_SATURNE), reglages: AVEC_PARIS } });
  // Les paris n’ouvrent qu’à leur palier (evolution.ts) : la partie en est là, et le tour de j1 recommence.
  banc.partie.s.tour = tourNouveaute("paris", banc.partie.s.toursTotal, banc.partie.graphe.plateau);
  banc.partie.transaction(() => banc.partie.aller("tour_joueur"));
  avancerJusquaTour(banc, "j1");
  banc.partie.s.caseBlink = "P20";
  installer(banc, { j1: { pieces: 20 }, j2: { pieces: 20 }, j3: { pieces: 20 } });
  return banc;
}
const prive = (b: Banc, id: string) => b.partie.etatPrive(id)!;
const parier = (b: Banc, id: string, choix: ChoixPari, mise = 5) => b.partie.agir(id, { type: "parier", choix, mise });
const evts = <T extends Evenement["type"]>(b: Banc, type: T) => b.rec.evenements.filter((e): e is Extract<Evenement, { type: T }> => e.type === type);

/** Le joueur actif fait `face` (dé pipé, sans Dé choisi) et le dé s’arrête à la télé. */
function faire(b: Banc, face: number, regler = true): void {
  const { rng } = b.partie;
  const entier = rng.entier.bind(rng);
  rng.entier = (min, max) => {
    rng.entier = entier;
    void min;
    void max;
    return face;
  };
  b.partie.agir(b.partie.s.joueurActifId!, { type: "lancer_de" });
  avancerJusqua(b, () => b.partie.s.etape !== "choix", 20_000, 50);
  if (regler) avancerJusqua(b, () => b.partie.s.etape !== "de", 20_000, 50);
}

describe("gains", () => {
  const b = { surTranche: 5, moitieFois: 1, chiffreFois: 5, serieDes: 3, serieBonus: 3 };
  it.each([
    ["sur", 5, 1], ["sur", 9, 1], ["sur", 13, 2], ["petit", 5, 5], ["grand", 13, 13], ["4", 5, 25], ["6", 1, 5],
  ] as const)("%s, mise %i : +%i", (choix, mise, gain) => expect(gainPari(choix, mise, b)).toBe(gain));

  it("chaque choix gagne sur les bonnes faces", () => {
    const faces = (c: ChoixPari) => [1, 2, 3, 4, 5, 6].filter((f) => pariGagnant(c, f));
    expect([faces("sur"), faces("petit"), faces("grand"), faces("3")]).toEqual([[2, 3, 4, 5, 6], [1, 2, 3], [4, 5, 6], [3]]);
  });
});

describe("ouverture et fermeture", () => {
  it("pas de pari avant leur palier : le dé part tout de suite", () => {
    const b = bancParis();
    b.partie.s.tour = tourNouveaute("paris", b.partie.s.toursTotal, b.partie.graphe.plateau) - 1;
    b.partie.transaction(() => b.partie.aller("tour_joueur"));
    avancerJusquaTour(b, "j1");
    expect(prive(b, "j2").pari).toBeUndefined();
    b.partie.agir("j1", { type: "lancer_de" });
    expect(b.partie.s.etape).toBe("de");
  });

  it("s’ouvrent dès l’annonce, pour les autres seulement", () => {
    const b = bancParis();
    faire(b, 4);
    avancerJusquaEtape(b, "annonce", "j2");
    expect(prive(b, "j1").pari).toMatchObject({ ouvert: true, surJoueurId: "j2", mien: null, passe: false, resultat: null, serie: 0 });
    expect(prive(b, "j2").pari).toBeUndefined();
    parier(b, "j1", "grand");
    expect(prive(b, "j1").pari?.mien).toEqual({ choix: "grand", mise: 5 });
    expect(prive(b, "j3").pari?.mien).toBeNull();
    expect(JSON.stringify(b.partie.etatPublic())).not.toContain("grand");
  });

  it("la première fois, la télé explique la règle avant que les paris s’ouvrent", () => {
    const b = bancParis();
    b.partie.s.notionsVues = Object.keys(NOTIONS).filter((n) => n !== "paris");
    faire(b, 4);
    avancerJusquaEtape(b, "annonce", "j2");
    expect(evts(b, "notion").at(-1)).toMatchObject({ notion: "paris", premiere: true });
    expect(prive(b, "j1").pari).toBeUndefined();
    avancerJusquaTour(b, "j2");
    expect(prive(b, "j1").pari?.ouvert).toBe(true);
  });

  it("le dé attend ceux qui n’ont pas répondu, 5 s au plus après l’ouverture", () => {
    const b = bancParis();
    const ouverts = b.partie.s.paris!.ouvertsA;
    b.partie.agir("j1", { type: "lancer_de" });
    expect(b.partie.s.etape).toBe("choix");
    expect(prive(b, "j1").actionAttendue).toMatchObject({ type: "mon_tour", deJaLance: true, objetsUtilisables: [] });
    expect(() => b.partie.agir("j1", { type: "lancer_de" })).toThrow("déjà lancé");
    parier(b, "j2", "petit");
    expect(b.partie.s.etape).toBe("choix");
    avancerJusqua(b, () => b.partie.s.etape === "de", 10_000, 50);
    expect(b.horloge.maintenant() - ouverts).toBeGreaterThanOrEqual(MIN - 50);
    expect(b.horloge.maintenant() - ouverts).toBeLessThanOrEqual(MIN + 100);
    expect(() => parier(b, "j3", "petit")).toThrow("Trop tard");
    expect(prive(b, "j3").pari).toMatchObject({ ouvert: false, mien: null });
  });

  it("part tout de suite quand tout le monde a parié ou passé", () => {
    const b = bancParis();
    b.partie.agir("j1", { type: "lancer_de" });
    parier(b, "j2", "petit");
    b.partie.agir("j3", { type: "passer_pari" });
    expect(b.partie.s.etape).toBe("de");
    expect(evts(b, "de").at(-1)?.paris).toEqual({ tout: [] });
  });

  it("un téléphone déconnecté n’est pas attendu, et son départ libère le dé", () => {
    const b = bancParis();
    parier(b, "j2", "petit");
    b.partie.agir("j1", { type: "lancer_de" });
    expect(b.partie.s.etape).toBe("choix");
    b.partie.deconnecter("j3");
    expect(b.partie.s.etape).toBe("de");
  });

  it("on change d’avis, on passe, on revient", () => {
    const b = bancParis();
    parier(b, "j2", "petit");
    parier(b, "j2", "6", 2);
    expect(prive(b, "j2").pari?.mien).toEqual({ choix: "6", mise: 2 });
    b.partie.agir("j2", { type: "passer_pari" });
    expect(prive(b, "j2").pari).toMatchObject({ mien: null, passe: true });
    parier(b, "j2", "sur");
    expect(prive(b, "j2").pari).toMatchObject({ mien: { choix: "sur" }, passe: false });
  });

  it("le joueur actif prend son temps : les paris restent ouverts, le dé ne part pas tout seul", () => {
    const b = bancParis();
    b.horloge.avancer(10 * 60_000);
    expect(b.partie.s.etape).toBe("choix");
    parier(b, "j2", "petit");
    b.partie.agir("j3", { type: "passer_pari" });
    b.partie.transaction(() => jouerDefaut(b.partie)); // le Capitaine passe pour lui
    expect(b.partie.joueur("j1").tour.de).not.toBeNull();
  });
});

describe("mises refusées", () => {
  it.each([
    ["petit", 0], ["petit", 2.5], ["petit", -3], ["petit", 21], ["sur", 4],
  ] as const)("%s avec %f pièces", (choix, mise) => {
    const b = bancParis();
    expect(() => parier(b, "j2", choix, mise)).toThrow();
    expect(prive(b, "j2").pari?.mien).toBeNull();
  });

  it("sur son propre dé, et messages mal formés", () => {
    const b = bancParis();
    expect(() => parier(b, "j1", "petit")).toThrow("son propre dé");
    for (const brut of [{ type: "parier" }, { type: "parier", choix: "7", mise: 1 }, { type: "parier", choix: "petit", mise: "5" }, { type: "parier", choix: "petit", mise: Infinity }]) {
      expect(() => parserAction(brut)).toThrow();
    }
    expect(parserAction({ type: "parier", choix: "petit", mise: 5, triche: 1 })).toEqual({ type: "parier", choix: "petit", mise: 5 });
  });
});

describe("règlement", () => {
  it("rien ne filtre avant l’arrêt du dé à la télé, puis tout se règle d’un coup", () => {
    const b = bancParis();
    b.partie.s.citerne = 10;
    parier(b, "j2", "grand", 5);
    parier(b, "j3", "2", 20);
    faire(b, 5, false);
    expect(evts(b, "de").at(-1)).toMatchObject({ valeurs: [5], paris: { tout: [{ joueurId: "j3", mise: 20 }] } });
    expect(b.partie.joueur("j2").pieces).toBe(20);
    expect(prive(b, "j2").pari).toMatchObject({ ouvert: false, resultat: null });
    avancerJusqua(b, () => b.partie.s.etape !== "de", 20_000, 50);
    expect(evts(b, "paris")).toHaveLength(1);
    const e = evts(b, "paris")[0]!;
    expect(e).toMatchObject({ resultats: [{ joueurId: "j2", delta: 5, pieces: 25, serie: 1, bonus: 0 }, { joueurId: "j3", delta: -20, pieces: 0, serie: 0, bonus: 0 }], citerne: 30 });
    expect(b.partie.s.citerne).toBe(30);
    expect(prive(b, "j2").pari?.resultat).toEqual({ choix: "grand", mise: 5, gagne: true, delta: 5, bonus: 0 });
    expect(prive(b, "j3").pari?.resultat).toMatchObject({ gagne: false, delta: -20 });
    expect(decrireEvenement(b.partie, e)).toBe("Paris : Joueur2 +5, Joueur3 -20.");
  });

  it("la Citerne ne dépasse pas son maximum", () => {
    const b = bancParis();
    b.partie.s.citerne = 35;
    parier(b, "j2", "1", 20);
    faire(b, 5);
    expect(b.partie.s.citerne).toBe(REGLAGES.attractions.citerne.max);
    expect(b.partie.joueur("j2").pieces).toBe(0);
  });

  it("zéro pièce : mise offerte, une erreur ne coûte rien, le presque sûr n’est pas offert", () => {
    const b = bancParis();
    installer(b, { j2: { pieces: 0 }, j3: { pieces: 0 } });
    expect(() => parier(b, "j2", "sur")).toThrow("5 pièces");
    parier(b, "j2", "4", 99);
    parier(b, "j3", "petit", 0);
    expect(prive(b, "j2").pari?.mien).toEqual({ choix: "4", mise: 1, offert: true });
    faire(b, 4);
    expect([b.partie.joueur("j2").pieces, b.partie.joueur("j3").pieces]).toEqual([5, 0]);
    expect(evts(b, "de").at(-1)?.paris?.tout).toEqual([]);
  });

  it("des pièces chipées entre le pari et le dé : la mise se ramène à ce qui reste", () => {
    const b = bancParis();
    parier(b, "j2", "petit", 20);
    installer(b, { j2: { pieces: 8 } });
    parier(b, "j3", "petit", 5);
    installer(b, { j3: { pieces: 0 } });
    faire(b, 6);
    expect(prive(b, "j2").pari?.resultat).toMatchObject({ mise: 8, delta: -8 });
    expect(prive(b, "j3").pari?.resultat).toMatchObject({ mise: 1, offert: true, delta: 0 });
  });
});

describe("série", () => {
  it("+3 dès la troisième d’affilée ; le presque sûr la garde sans l’allonger ; une erreur la casse ; passer la garde", () => {
    const b = bancParis();
    const j2 = b.partie.joueur("j2");
    const essai = (serie: number, choix: ChoixPari | null, face: number) => {
      const c = bancParis();
      c.partie.joueur("j2").serieParis = serie;
      if (choix) parier(c, "j2", choix, 5);
      else c.partie.agir("j2", { type: "passer_pari" });
      faire(c, face);
      return [c.partie.joueur("j2").serieParis, c.partie.joueur("j2").pieces, prive(c, "j2").pari?.resultat?.bonus ?? null];
    };
    expect(j2.serieParis).toBeUndefined();
    expect(essai(1, "grand", 4)).toEqual([2, 25, 0]);
    expect(essai(2, "grand", 4)).toEqual([3, 28, 3]);
    expect(essai(3, "4", 4)).toEqual([4, 48, 3]);
    expect(essai(3, "sur", 4)).toEqual([3, 21, 0]);
    expect(essai(3, "sur", 1)).toEqual([0, 15, 0]);
    expect(essai(3, "petit", 4)).toEqual([0, 15, 0]);
    expect(essai(3, null, 4)).toEqual([3, 20, null]);
  });
});

describe("cas particuliers", () => {
  it("deux dés et Ancre : le pari compte sur la face du premier dé", () => {
    const b = bancParis();
    Object.assign(b.partie.joueur("j1").tour.modif, { deDouble: true, ancre: true });
    parier(b, "j2", "6", 1);
    faire(b, 6);
    expect(evts(b, "de").at(-1)!.valeurs).toHaveLength(2);
    expect(b.partie.joueur("j2").pieces).toBe(25);
  });

  it("Dé choisi : mises rendues, série gardée, rien à la télé", () => {
    const b = bancParis();
    b.partie.joueur("j2").serieParis = 2;
    b.partie.joueur("j1").tour.modif.deChoisi = 6;
    parier(b, "j2", "6", 20);
    faire(b, 1);
    expect(evts(b, "de").at(-1)).toMatchObject({ valeurs: [6] });
    expect(evts(b, "de").at(-1)!.paris).toBeUndefined();
    expect(evts(b, "paris")).toHaveLength(0);
    expect(b.partie.joueur("j2")).toMatchObject({ pieces: 20, serieParis: 2 });
    expect(prive(b, "j2").pari?.resultat).toMatchObject({ rendu: true, delta: 0 });
  });

  it("« Un dé pour tous » : pas de pari, le dé n’attend personne", () => {
    const b = bancParis();
    faire(b, 4);
    b.partie.s.evenement = { id: "un_de_pour_tous", nom: "Un dé pour tous", texte: "", rappel: "", etape: "actif", tourFin: b.partie.s.tour, valeur: 4 };
    avancerJusquaTour(b, "j2");
    expect(prive(b, "j1").pari).toBeUndefined();
    b.partie.agir("j2", { type: "lancer_de" });
    expect(b.partie.s.etape).toBe("de");
  });

  it("un bot ne parie pas et n’est pas attendu", () => {
    const b = bancParis();
    for (const id of ["j2", "j3"]) b.partie.joueur(id).estBot = true;
    b.partie.agir("j1", { type: "lancer_de" });
    expect(b.partie.s.etape).toBe("de");
  });

  it("le joueur actif se déconnecte après avoir frappé son dé : le dé part quand même à l’heure", () => {
    const b = bancParis();
    const ouverts = b.partie.s.paris!.ouvertsA;
    b.partie.agir("j1", { type: "lancer_de" });
    b.partie.deconnecter("j1");
    expect(b.partie.s.etape).toBe("choix");
    avancerJusqua(b, () => b.partie.s.etape === "de", 10_000, 50);
    expect(b.horloge.maintenant() - ouverts).toBeLessThanOrEqual(MIN + 100);
  });

  it("pause : personne ne parie, le dé frappé attend la reprise", () => {
    const b = bancParis();
    b.partie.agir("j1", { type: "lancer_de" });
    mettreEnPause(b.partie, null);
    expect(() => parier(b, "j2", "petit")).toThrow();
    b.horloge.avancer(60_000);
    expect(b.partie.s.etape).toBe("choix");
    reprendre(b.partie);
    parier(b, "j2", "petit");
    avancerJusqua(b, () => b.partie.s.etape === "de", MIN + 200, 50);
  });

  it("sauvegarde : le tour repart avec des paris neufs, la série reste", () => {
    const b = bancParis();
    b.partie.joueur("j3").serieParis = 2;
    parier(b, "j3", "grand");
    faire(b, 5);
    avancerJusquaTour(b, "j2");
    parier(b, "j3", "petit");
    const etat = JSON.parse(JSON.stringify(b.partie.instantaneArret())) as EtatMoteur;
    const h = new HorlogeSimulee();
    const p = Partie.restaurer({ code: "ABCD", horloge: h, reglages: AVEC_PARIS }, etat);
    p.rejoindre("appareil-3");
    expect(p.s.joueurActifId).toBe("j2");
    expect(p.s.paris).toMatchObject({ ferme: false, mises: {}, resultats: null });
    expect(p.joueur("j3").serieParis).toBe(3);
    expect(p.joueur("j3").pieces).toBe(28);
  });

  it("une partie d’avant les paris reprend et va jusqu’au bout", () => {
    const etat = JSON.parse(JSON.stringify(bancParis().partie.instantaneArret())) as EtatMoteur;
    delete etat.paris;
    const h = new HorlogeSimulee();
    const p = Partie.restaurer({ code: "ABCD", horloge: h, reglages: AVEC_PARIS }, etat);
    for (const n of [1, 2, 3]) p.rejoindre(`appareil-${n}`);
    for (let i = 0; i < 100_000 && p.s.phase !== "podium"; i++) {
      h.avancer(1000);
      p.transaction(() => jouerDefaut(p));
    }
    expect(p.s.phase).toBe("podium");
  });
});

describe("partie entière, tout le monde parie au hasard", () => {
  it.each([3, 11, 27])("graine %i : elle finit, sans pièce négative ni Citerne débordée", (graine) => {
    const b = banc3({ humains: 4, graine, partie: { plateau: new GraphePlateau(PLATEAU_POTAGER_SATURNE), reglages: REGLAGES } });
    const p = b.partie;
    let x = graine;
    const hasard = (n: number) => (x = (x * 48271) % 2147483647) % n;
    const choix: ChoixPari[] = ["sur", "petit", "grand", "1", "4", "6"];
    let regles = 0;
    for (let i = 0; i < 200_000 && p.s.phase !== "podium"; i++) {
      b.horloge.avancer(500);
      for (const j of p.s.joueurs) {
        const pari = p.etatPrive(j.id)?.pari;
        if (pari?.resultat) regles++;
        if (pari?.ouvert && !pari.mien && hasard(3) > 0) {
          const c = choix[hasard(choix.length)]!;
          const mise = hasard(4) === 0 ? j.pieces : 1 + hasard(Math.max(1, j.pieces));
          if (c !== "sur" || mise >= 5) p.agir(j.id, { type: "parier", choix: c, mise: Math.min(mise, j.pieces) });
        }
        expect(j.pieces).toBeGreaterThanOrEqual(0);
      }
      p.transaction(() => jouerDefaut(p)); // personne n’a de délai : chacun joue son choix par défaut
      expect(p.s.citerne).toBeLessThanOrEqual(REGLAGES.attractions.citerne.max);
    }
    expect(p.s.phase).toBe("podium");
    expect(regles).toBeGreaterThan(20);
    expect(b.rec.evenements.filter((e) => e.type === "paris").length).toBeGreaterThan(20);
  });
});
