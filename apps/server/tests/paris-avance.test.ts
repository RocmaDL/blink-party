// Paris d’avance et combinés (docs/superpowers/specs/2026-12-28-retours-soiree.md, §11).
import { GAIN_COMBINE_MAX, PLATEAU_POTAGER_SATURNE, TICKETS_MAX, tourNouveaute, type ActionJoueur, type ChoixPari, type SelectionPari } from "@blink/shared";
import { describe, expect, it } from "vitest";
import { parserAction } from "../src/moteur/actions.js";
import { jouerDefaut } from "../src/moteur/attente-moteur.js";
import { HorlogeSimulee } from "../src/moteur/horloge.js";
import { Partie } from "../src/moteur/partie.js";
import { GraphePlateau } from "../src/moteur/plateau.js";
import { REGLAGES } from "../src/moteur/reglages.js";
import { retirerJoueur } from "../src/moteur/recompenses.js";
import type { EtatMoteur } from "../src/moteur/types.js";
import { avancerJusqua, avancerJusquaEtape, avancerJusquaTour, bancPotager, evenementsDe, installer, sansEvenements, type Banc } from "./aides.js";

const AVEC_PARIS = { ...sansEvenements(), paris: REGLAGES.paris, evolution: REGLAGES.evolution };
const FOND = REGLAGES.attractions.citerne.depart;

/** Tour `tour` sur 10, au choix de j1, paris ouverts, 20 pièces chacun. */
function bancAvance(options: { humains?: number; tour?: number } = {}): Banc {
  const b = bancPotager({ humains: options.humains ?? 3, partie: { reglages: AVEC_PARIS } });
  Object.assign(b.partie.s, { tour: options.tour ?? 5, toursTotal: 10 });
  b.partie.transaction(() => b.partie.aller("tour_joueur")); // le tour de j1 recommence, avec ses paris
  avancerJusquaTour(b, "j1");
  installer(b, Object.fromEntries(b.partie.s.joueurs.map((j) => [j.id, { pieces: 20 }])));
  b.rec.evenements.length = 0;
  return b;
}
const de = (joueurId: string, choix: ChoixPari, tour = 5): SelectionPari => ({ tour, joueurId, choix });
const miser = (b: Banc, id: string, mise: number, ...selections: SelectionPari[]) => b.partie.agir(id, { type: "parier_avance", selections, mise });
const avance = (b: Banc, id: string) => b.partie.etatPrive(id)!.parisAvance;
const pieces = (b: Banc, id: string) => b.partie.joueur(id).pieces;
const regles = (b: Banc) => evenementsDe(b, "pari_avance").map(({ id: _i, tour: _t, type: _y, ...r }) => r);

/** Le joueur actif fait `face`, sans Dé choisi ; le dé part (les paris du moment sont passés) et s’arrête à la télé. */
function faire(b: Banc, face: number, arreter = true): void {
  const { rng, s } = b.partie;
  const actif = s.joueurActifId!;
  const entier = rng.entier.bind(rng);
  b.partie.agir(actif, { type: "lancer_de" });
  if (s.etape === "choix") {
    rng.entier = () => face;
    avancerJusqua(b, () => s.etape !== "choix", 20_000, 50);
    rng.entier = entier;
  } else b.partie.joueur(actif).tour.valeursDe = [face];
  if (arreter) avancerJusqua(b, () => s.etape !== "de", 20_000, 50);
}

describe("les dés à venir", () => {
  it("l’ordre réel : cette manche puis la suivante, sans le sien, et jamais pendant son tour", () => {
    const b = bancAvance();
    expect(avance(b, "j1")).toBeUndefined();
    expect(avance(b, "j2")!.des).toEqual([{ tour: 5, joueurId: "j1" }, { tour: 5, joueurId: "j3" }, { tour: 6, joueurId: "j1" }, { tour: 6, joueurId: "j3" }]);
    faire(b, 3);
    expect(avance(b, "j3")!.des).toEqual([{ tour: 5, joueurId: "j2" }, { tour: 6, joueurId: "j1" }, { tour: 6, joueurId: "j2" }]);
    expect(() => miser(b, "j1", 1, de("j2", "petit"))).toThrow("propre tour");
  });

  it("rien avant le palier des paris, ni paris du moment ni paris d’avance", () => {
    const palier = tourNouveaute("paris", 10, PLATEAU_POTAGER_SATURNE);
    const avant = bancAvance({ tour: palier - 1 });
    expect(avance(avant, "j2")).toBeUndefined();
    expect(avant.partie.etatPrive("j2")!.pari).toBeUndefined();
    expect(() => miser(avant, "j2", 1, de("j1", "petit", palier - 1))).toThrow();
    const apres = bancAvance({ tour: palier });
    expect(avance(apres, "j2")!.des).toHaveLength(4);
    expect(apres.partie.etatPrive("j2")!.pari?.ouvert).toBe(true);
  });

  it("rien après le dernier tour, et rien pour le prochain dé d’un joueur en prison", () => {
    const dernier = bancAvance({ tour: 10 });
    expect(avance(dernier, "j2")!.des.map((d) => d.tour)).toEqual([10, 10]);
    const b = bancAvance();
    b.partie.joueur("j3").chaos = { prison: true };
    expect(avance(b, "j2")!.des).toEqual([{ tour: 5, joueurId: "j1" }, { tour: 6, joueurId: "j1" }, { tour: 6, joueurId: "j3" }]);
  });

  it("un tour de plus (Chaos) ne rouvre pas le dé de cette manche", () => {
    const b = bancAvance();
    miser(b, "j2", 4, de("j1", "grand"));
    faire(b, 5);
    expect(regles(b)).toHaveLength(1);
    b.partie.joueur("j1").chaos = { rejoue: true };
    b.partie.transaction(() => b.partie.aller("tour_joueur"));
    expect(avance(b, "j2")!.des[0]).toEqual({ tour: 5, joueurId: "j3" });
    expect(b.partie.etatPrive("j2")!.pari?.ouvert).toBe(true); // le pari du moment, lui, reste possible
  });
});

describe("miser et annuler", () => {
  it("la mise part tout de suite, et revient si l’on annule avant le premier dé", () => {
    const b = bancAvance();
    miser(b, "j2", 5, de("j3", "grand"));
    expect(pieces(b, "j2")).toBe(15);
    const t = avance(b, "j2")!.tickets[0]!;
    expect(t).toMatchObject({ mise: 5, gain: 5, annulable: true, selections: [{ tour: 5, joueurId: "j3", choix: "grand", etat: "attente" }] });
    expect(JSON.stringify(b.partie.etatPrive("j3"))).not.toContain(t.id);
    expect(() => b.partie.agir("j3", { type: "annuler_pari_avance", id: t.id })).toThrow();
    b.partie.agir("j2", { type: "annuler_pari_avance", id: t.id });
    expect([pieces(b, "j2"), avance(b, "j2")!.tickets]).toEqual([20, []]);
    expect(() => b.partie.agir("j2", { type: "annuler_pari_avance", id: t.id })).toThrow();
  });

  it("plus d’annulation dès qu’un dé du ticket est parti", () => {
    const b = bancAvance();
    miser(b, "j2", 5, de("j1", "grand"), de("j3", "petit"));
    faire(b, 5, false);
    const id = avance(b, "j2")!.tickets[0]!.id;
    expect(avance(b, "j2")!.tickets[0]!.annulable).toBe(false);
    expect(() => b.partie.agir("j2", { type: "annuler_pari_avance", id })).toThrow("Trop tard");
    avancerJusqua(b, () => b.partie.s.etape !== "de", 20_000, 50);
    expect(avance(b, "j2")!.tickets[0]).toMatchObject({ annulable: false, selections: [{ etat: "juste" }, { etat: "attente" }] });
  });

  it.each<[string, number, SelectionPari[]]>([
    ["mise nulle", 0, [de("j3", "petit")]],
    ["mise à virgule", 1.5, [de("j3", "petit")]],
    ["plus que ses pièces", 21, [de("j3", "petit")]],
    ["combiné au-delà de 10", 11, [de("j1", "petit"), de("j3", "petit")]],
    ["aucune sélection", 1, []],
    ["deux fois le même dé", 1, [de("j3", "petit"), de("j3", "grand")]],
    ["son propre dé", 1, [de("j2", "petit")]],
    ["presque sûr", 5, [de("j3", "sur")]],
    ["dé d’une manche passée", 1, [de("j3", "petit", 4)]],
    ["dé dans deux manches", 1, [de("j3", "petit", 7)]],
    ["joueur inconnu", 1, [de("j9", "petit")]],
  ])("refusé : %s", (_nom, mise, selections) => {
    const b = bancAvance();
    expect(() => miser(b, "j2", mise, ...selections)).toThrow();
    expect([pieces(b, "j2"), avance(b, "j2")!.tickets]).toEqual([20, []]);
  });

  it("refusé : dé en train de partir, dé parti, trop de tickets", () => {
    const b = bancAvance();
    b.partie.agir("j1", { type: "lancer_de" }); // il attend les paris du moment
    expect(b.partie.s.etape).toBe("choix");
    expect(() => miser(b, "j2", 1, de("j1", "petit"))).toThrow("Trop tard");
    for (let i = 0; i < TICKETS_MAX; i++) miser(b, "j2", 1, de("j3", "petit"));
    expect(() => miser(b, "j2", 1, de("j3", "petit"))).toThrow(`${TICKETS_MAX}`);
    miser(b, "j3", 1, de("j2", "petit")); // le plafond est par joueur
  });

  it("messages mal formés", () => {
    const bon = { type: "parier_avance", selections: [{ tour: 5, joueurId: "j3", choix: "petit", triche: 1 }], mise: 2 };
    expect(parserAction(bon)).toEqual({ type: "parier_avance", selections: [{ tour: 5, joueurId: "j3", choix: "petit" }], mise: 2 } satisfies ActionJoueur);
    for (const brut of [
      { ...bon, selections: undefined }, { ...bon, selections: "j3" }, { ...bon, selections: [null] }, { ...bon, mise: "2" }, { ...bon, mise: NaN },
      { ...bon, selections: [{ tour: 5.5, joueurId: "j3", choix: "petit" }] }, { ...bon, selections: [{ tour: 5, joueurId: "j3", choix: "7" }] },
      { ...bon, selections: Array(5).fill(bon.selections[0]) }, { type: "annuler_pari_avance" }, { type: "annuler_pari_avance", id: "x".repeat(41) },
    ]) expect(() => parserAction(brut)).toThrow();
  });
});

describe("règlement, quand le dé s’arrête à la télé", () => {
  it("ticket simple gagné : rien ne filtre avant l’arrêt, puis la mise revient avec son gain", () => {
    const b = bancAvance();
    miser(b, "j2", 5, de("j1", "4"));
    faire(b, 4, false);
    expect([pieces(b, "j2"), regles(b)]).toEqual([15, []]);
    expect(avance(b, "j2")!.tickets[0]!.selections[0]!.etat).toBe("attente");
    avancerJusqua(b, () => b.partie.s.etape !== "de", 20_000, 50);
    expect(pieces(b, "j2")).toBe(45);
    expect(regles(b)).toEqual([{ joueurId: "j2", combine: false, gagne: true, delta: 25, pieces: 45 }]);
    expect(avance(b, "j2")).toMatchObject({ tickets: [], derniers: [{ gagne: true, delta: 25, combine: false }] });
  });

  it("ticket simple perdu : la mise coule dans la Citerne", () => {
    const b = bancAvance();
    miser(b, "j2", 5, de("j1", "4"));
    faire(b, 3);
    expect([pieces(b, "j2"), b.partie.s.citerne]).toEqual([15, FOND + 5]);
    expect(regles(b)).toEqual([{ joueurId: "j2", combine: false, gagne: false, delta: -5, pieces: 15 }]);
  });

  it("deux dés : seul le premier compte", () => {
    const b = bancAvance();
    b.partie.joueur("j1").tour.modif.deDouble = true;
    miser(b, "j2", 1, de("j1", "2"));
    b.partie.agir("j3", { type: "passer_pari" });
    const { rng } = b.partie;
    const entier = rng.entier.bind(rng);
    const faces = [2, 6]; // le dé, puis le second
    rng.entier = () => faces.shift() ?? 1;
    b.partie.agir("j1", { type: "lancer_de" });
    rng.entier = entier;
    expect(b.partie.joueur("j1").tour.valeursDe).toEqual([2, 6]);
    avancerJusqua(b, () => b.partie.s.etape !== "de", 20_000, 50);
    expect(regles(b)).toMatchObject([{ gagne: true, delta: 5 }]);
  });

  it("combiné gagné sur deux dés : les cotes se multiplient", () => {
    const b = bancAvance();
    miser(b, "j2", 4, de("j1", "grand"), de("j3", "petit"));
    expect(avance(b, "j2")!.tickets[0]!.gain).toBe(12);
    faire(b, 6);
    expect(regles(b)).toEqual([]);
    avancerJusquaTour(b, "j2");
    faire(b, 1);
    avancerJusquaTour(b, "j3");
    faire(b, 1);
    expect(regles(b)).toEqual([{ joueurId: "j2", combine: true, gagne: true, delta: 12, pieces: pieces(b, "j2") }]);
  });

  it("combiné : il tombe à la première erreur, sans attendre la suite", () => {
    const b = bancAvance();
    miser(b, "j2", 4, de("j1", "grand"), de("j3", "petit"), de("j1", "petit", 6));
    faire(b, 1);
    expect(regles(b)).toEqual([{ joueurId: "j2", combine: true, gagne: false, delta: -4, pieces: 16 }]);
    expect(avance(b, "j2")!.tickets).toEqual([]);
  });

  it("le gain d’un combiné est plafonné, celui d’un ticket simple non", () => {
    const b = bancAvance();
    miser(b, "j2", 10, de("j1", "4"), de("j3", "4"));
    expect(avance(b, "j2")!.tickets[0]!.gain).toBe(GAIN_COMBINE_MAX);
    installer(b, { j3: { pieces: 30 } });
    miser(b, "j3", 30, de("j1", "4"));
    expect(avance(b, "j3")!.tickets[0]!.gain).toBe(150);
  });
});

describe("dés qui ne comptent pas", () => {
  it("Dé choisi : la sélection s’annule, le combiné continue avec la cote qui reste", () => {
    const b = bancAvance();
    miser(b, "j2", 5, de("j1", "grand"), de("j3", "petit"));
    miser(b, "j2", 3, de("j1", "grand"));
    b.partie.joueur("j1").tour.modif.deChoisi = 6;
    expect(avance(b, "j2")!.des.some((d) => d.joueurId === "j1" && d.tour === 5)).toBe(false);
    faire(b, 1);
    expect(regles(b)).toEqual([{ joueurId: "j2", combine: false, gagne: false, rendu: true, delta: 0, pieces: 15 }]);
    expect(avance(b, "j2")!.tickets).toMatchObject([{ gain: 5, selections: [{ etat: "annule" }, { etat: "attente" }] }]);
  });

  it("« Un dé pour tous » : toute la manche s’annule, la suivante reste", () => {
    const b = bancAvance();
    miser(b, "j2", 5, de("j3", "petit"));
    miser(b, "j2", 5, de("j3", "petit"), de("j3", "petit", 6));
    b.partie.s.evenement = { id: "un_de_pour_tous", nom: "Un dé pour tous", texte: "", rappel: "", etape: "actif", tourFin: 5, valeur: 4 };
    expect(avance(b, "j2")!.des.map((d) => d.tour)).toEqual([6, 6]);
    faire(b, 4);
    avancerJusquaEtape(b, "annonce", "j2");
    expect(regles(b)).toMatchObject([{ rendu: true, delta: 0 }]);
    expect(b.partie.s.parisAvance!.tickets).toMatchObject([{ selections: [{ etat: "annule" }, { etat: "attente" }] }]);
  });

  it("prison, joueur retiré : la mise est rendue au tour suivant", () => {
    const b = bancAvance({ humains: 4 });
    miser(b, "j2", 5, de("j3", "petit"));
    miser(b, "j2", 6, de("j4", "petit"));
    b.partie.joueur("j3").chaos = { prison: true };
    b.partie.transaction(() => retirerJoueur(b.partie, b.partie.joueur("j4")));
    expect(pieces(b, "j2")).toBe(9);
    faire(b, 4);
    avancerJusquaEtape(b, "annonce", "j2");
    expect(regles(b).map((r) => [r.rendu, r.pieces])).toEqual([[true, 14], [true, 20]]);
  });

  it("tour abandonné : la mise est rendue", () => {
    const b = bancAvance();
    miser(b, "j3", 5, de("j1", "petit"));
    b.partie.s.indexJoueurActif = 1;
    b.partie.s.joueurActifId = "j2";
    b.partie.transaction(() => b.partie.aller("tour_joueur"));
    expect(pieces(b, "j3")).toBe(20);
  });

  it("après le dernier dé de la partie, plus aucun ticket", () => {
    const b = bancAvance({ tour: 10 });
    miser(b, "j2", 5, de("j1", "petit", 10), de("j3", "petit", 10));
    b.partie.transaction(() => b.partie.aller("bonus_fin"));
    expect([pieces(b, "j2"), b.partie.s.parisAvance!.tickets]).toEqual([20, []]);
    expect(regles(b)).toMatchObject([{ rendu: true, combine: true, delta: 0 }]);
  });
});

describe("la table", () => {
  it("un ticket simple sur ce dé vaut réponse, un combiné non", () => {
    const b = bancAvance();
    miser(b, "j2", 1, de("j1", "petit"));
    b.partie.agir("j3", { type: "passer_pari" });
    b.partie.agir("j1", { type: "lancer_de" });
    expect(b.partie.s.etape).toBe("de");
    const c = bancAvance();
    miser(c, "j2", 1, de("j1", "petit"), de("j3", "petit"));
    c.partie.agir("j3", { type: "passer_pari" });
    c.partie.agir("j1", { type: "lancer_de" });
    expect(c.partie.s.etape).toBe("choix");
  });

  it("le pari du moment et le ticket d’avance se règlent ensemble", () => {
    const b = bancAvance();
    b.partie.agir("j2", { type: "parier", choix: "grand", mise: 5 });
    miser(b, "j2", 15, de("j1", "grand")); // il lui reste 5 pièces, de quoi couvrir le pari du moment
    faire(b, 5);
    expect(b.rec.evenements.filter((e) => e.type === "pari_avance" || e.type === "paris").map((e) => e.type)).toEqual(["pari_avance", "paris"]);
    expect(pieces(b, "j2")).toBe(40);
  });

  it("les mêmes pièces ne se misent pas deux fois : le pari du moment se ramène à ce qui reste", () => {
    const b = bancAvance();
    b.partie.agir("j2", { type: "parier", choix: "grand", mise: 20 });
    miser(b, "j2", 18, de("j3", "petit"));
    faire(b, 1);
    expect(b.partie.etatPrive("j2")!.pari?.resultat).toMatchObject({ mise: 2, delta: -2 });
    expect(pieces(b, "j2")).toBe(0);
  });

  it("pendant que le dé roule, la mise du moment est déjà jouée : elle ne sert pas à un ticket d’avance", () => {
    const b = bancAvance();
    b.partie.agir("j2", { type: "parier", choix: "grand", mise: 20 });
    faire(b, 1, false);
    expect(b.partie.s.etape).toBe("de");
    expect(avance(b, "j2")!.engage).toBe(20);
    expect(() => miser(b, "j2", 1, de("j3", "petit"))).toThrow("pas assez de pièces");
    avancerJusqua(b, () => b.partie.s.etape !== "de", 20_000, 50);
    expect(pieces(b, "j2")).toBe(0);
    expect(avance(b, "j2")!.engage).toBeUndefined();
  });

  it("un joueur quitte : ses tickets disparaissent, ceux des autres sur son dé restent", () => {
    const b = bancAvance();
    miser(b, "j2", 5, de("j3", "petit"));
    miser(b, "j3", 5, de("j2", "petit"));
    b.partie.quitter("j2");
    faire(b, 4);
    expect(b.partie.s.parisAvance!.tickets.map((t) => t.joueurId)).toEqual(["j3"]);
    expect([pieces(b, "j2"), b.partie.s.citerne]).toEqual([15, FOND + 5]);
    expect(regles(b)).toEqual([]);
    expect(b.partie.etatPrive("j2")!.parisAvance).toBeUndefined();
  });

  it("la télé ne montre pas les tickets du téléphone incrusté", () => {
    const vus: unknown[] = [];
    const b = bancAvance();
    b.partie.ecouteur.miroir = (e) => vus.push(e);
    miser(b, "j2", 5, de("j1", "petit", 6));
    b.partie.montrerTelephone(true);
    avancerJusqua(b, () => b.partie.s.phase === "annonce_tour");
    b.horloge.avancer(500);
    expect(vus.length).toBeGreaterThan(0);
    expect(JSON.stringify(vus)).not.toContain("parisAvance");
  });

  it("sauvegarde : mise et ticket reviennent ensemble ; un ancien instantané se lit encore", () => {
    const b = bancAvance();
    miser(b, "j2", 5, de("j3", "petit", 6));
    faire(b, 5);
    avancerJusquaTour(b, "j2");
    const etat = JSON.parse(JSON.stringify(b.partie.instantaneArret())) as EtatMoteur;
    const reprendre = (e: EtatMoteur) => {
      const p = Partie.restaurer({ code: "ABCD", horloge: new HorlogeSimulee(), reglages: AVEC_PARIS, botsActifs: false }, e);
      for (const n of [1, 2, 3]) p.rejoindre(`appareil-${n}`);
      return p;
    };
    const p = reprendre(etat);
    expect(p.s.parisAvance!.tickets).toMatchObject([{ joueurId: "j2", mise: 5 }]);
    expect(p.joueur("j2").pieces).toBe(pieces(b, "j2"));
    const ancien = JSON.parse(JSON.stringify(etat)) as EtatMoteur;
    delete ancien.parisAvance;
    const q = reprendre(ancien);
    q.agir("j3", { type: "parier_avance", selections: [de("j1", "petit", 6)], mise: 1 });
    expect(q.etatPrive("j3")!.parisAvance!.tickets).toHaveLength(1);
  });
});

describe("partie entière, tout le monde parie d’avance au hasard", () => {
  it.each([5, 19])("graine %i : elle finit sans pièce négative, et aucun ticket ne reste", (graine) => {
    const b = bancPotager({ humains: 4, graine, partie: { plateau: new GraphePlateau(PLATEAU_POTAGER_SATURNE), reglages: REGLAGES } });
    const p = b.partie;
    let x = graine;
    const hasard = (n: number) => (x = (x * 48271) % 2147483647) % n;
    const choix: ChoixPari[] = ["petit", "grand", "1", "4", "6"];
    let mises = 0;
    for (let i = 0; i < 200_000 && p.s.phase !== "podium"; i++) {
      b.horloge.avancer(500);
      for (const j of p.s.joueurs) {
        expect(j.pieces).toBeGreaterThanOrEqual(0);
        const a = p.etatPrive(j.id)?.parisAvance;
        if (!a || a.des.length === 0 || a.tickets.length >= TICKETS_MAX || j.pieces === 0 || hasard(6) > 0) continue;
        const des = a.des.filter(() => hasard(2) === 0).slice(0, 4);
        if (des.length === 0) continue;
        const mise = 1 + hasard(Math.min(j.pieces, 10));
        p.agir(j.id, { type: "parier_avance", mise, selections: des.map((d) => ({ ...d, choix: choix[hasard(choix.length)]! })) });
        mises++;
      }
      p.transaction(() => jouerDefaut(p)); // personne n’a de délai : chacun joue son choix par défaut
      expect(p.s.citerne).toBeLessThanOrEqual(REGLAGES.attractions.citerne.max);
    }
    expect(p.s.phase).toBe("podium");
    expect(p.s.parisAvance!.tickets).toEqual([]);
    expect(mises).toBeGreaterThan(20);
    expect(evenementsDe(b, "pari_avance").length).toBe(mises);
  }, 60_000);
});
