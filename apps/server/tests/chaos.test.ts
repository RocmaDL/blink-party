// Case Chaos (docs/superpowers/specs/2026-12-28-retours-soiree.md, §6) : 11 mauvais, 7 bons, montants forts, l’alerte avant l’effet.
import { PLATEAU_POTAGER_SATURNE, type Evenement } from "@blink/shared";
import { describe, expect, it } from "vitest";
import voix from "../../../packages/shared/src/voix.json";
import type { ContexteChaos } from "../src/cases/chaos/contrat.js";
import { REGISTRE_CHAOS, declencherChaos } from "../src/cases/chaos/index.js";
import { REGISTRE_CASES } from "../src/cases/index.js";
import { HorlogeSimulee } from "../src/moteur/horloge.js";
import { Partie } from "../src/moteur/partie.js";
import { GraphePlateau } from "../src/moteur/plateau.js";
import { REGLAGES, type Reglages, type ReglagesChaos } from "../src/moteur/reglages.js";
import type { EtatMoteur } from "../src/moteur/types.js";
import { avancerJusqua, avancerJusquaEtape, avancerJusquaTour, bancPotager, evenementsDe, installer, lancerDeImpose, sansEvenements, type Banc } from "./aides.js";

const IDS = [...REGISTRE_CHAOS.keys()];
const MAUVAIS = IDS.filter((id) => !REGISTRE_CHAOS.get(id)!.bon);
const CITERNE = REGLAGES.attractions.citerne;

/** Réglages où la case Chaos ne tire que ces événements. */
function seulChaos(...ids: string[]): Reglages {
  const r = structuredClone(sansEvenements());
  r.chaos = r.chaos.filter((c) => ids.includes(c.id));
  return r;
}

/** Potager de Saturne, tour 7 sur 10 (le Chaos est ouvert), au choix de j1. */
function banc(reglages: Reglages = sansEvenements(), humains = 3): Banc {
  const b = bancPotager({ humains, partie: { reglages } });
  Object.assign(b.partie.s, { tour: 7, toursTotal: 10 });
  return b;
}

function contexte(b: Banc, id: string, joueurId = "j1"): ContexteChaos {
  return { api: b.partie.api, joueur: b.partie.joueur(joueurId), params: b.partie.reglages.chaos.find((c) => c.id === id) as ReglagesChaos };
}
const possible = (b: Banc, id: string, joueurId = "j1"): boolean => REGISTRE_CHAOS.get(id)!.possible?.(contexte(b, id, joueurId)) !== false;

/** Déclenche cet événement ; renvoie ce qui a été émis, dans l’ordre. */
function chaos(b: Banc, id: string, joueurId = "j1"): Evenement[] {
  const avant = b.rec.evenements.length;
  b.partie.transaction(() => declencherChaos(REGISTRE_CHAOS.get(id)!, contexte(b, id, joueurId)));
  return b.rec.evenements.slice(avant);
}
const phrase = (evts: Evenement[]): string => evts.flatMap((e) => (e.type === "chaos" ? [e.description.replaceAll("\u00a0", " ")] : [])).join("|");
const pieces = (b: Banc): number[] => b.partie.s.joueurs.map((j) => j.pieces);

/** Une table où les 18 événements peuvent tous arriver à j2, ni premier ni dernier. */
function tableComplete(): Banc {
  const b = banc();
  installer(b, {
    j1: { position: "P16", pieces: 40, blinks: 2, inventaire: ["ancre"] },
    j2: { position: "P15", pieces: 21, blinks: 1, inventaire: ["bouclier", "ancre"] },
    j3: { position: "P35", pieces: 8, blinks: 0, inventaire: [] },
  });
  return b;
}

describe("la liste", () => {
  it("18 événements, 11 mauvais et 7 bons, les mêmes dans le code, les réglages et la voix", () => {
    expect(MAUVAIS.sort()).toEqual(["blink_perdu", "blink_senvole", "bombe", "boulet", "braquage", "impot", "prison", "purge", "recul", "retour_depart", "troc_total"]);
    expect(IDS.filter((id) => !MAUVAIS.includes(id)).sort()).toEqual(["blink_cadeau", "cadeau_mystere", "jackpot", "pluie", "rejoue", "robin", "teleport_blink"]);
    expect(REGLAGES.chaos.map((c) => c.id).sort()).toEqual([...IDS].sort());
    for (const c of REGLAGES.chaos) expect(c.bon, c.id).toBe(REGISTRE_CHAOS.get(c.id)!.bon);
    for (const id of IDS) expect(Object.keys(voix), id).toContain(`chaos.${id}`);
  });

  it("poids : 70 mauvais, 30 bons ; perdre ou recevoir un Blink reste très rare", () => {
    const somme = (bon: boolean) => REGLAGES.chaos.reduce((t, c) => t + (c.bon === bon ? c.poids : 0), 0);
    expect([somme(false), somme(true)]).toEqual([70, 30]);
    for (const id of ["blink_perdu", "blink_cadeau"]) expect(REGLAGES.chaos.find((c) => c.id === id)!.poids).toBe(1);
  });

  it.each(IDS)("%s : l’alerte part avant ses effets, avec `bon`, le nom et 14 mots au plus", (id) => {
    const b = tableComplete();
    expect(possible(b, id, "j2")).toBe(true);
    const evts = chaos(b, id, "j2");
    expect(evts[0]).toMatchObject({ type: "chaos", joueurId: "j2", evenementChaos: id, bon: !MAUVAIS.includes(id) });
    expect(evts.filter((e) => e.type === "chaos")).toHaveLength(1);
    expect(phrase(evts)).toContain("Joueur2");
    expect(phrase(evts).match(/[\p{L}\p{N}’]+/gu)!.length).toBeLessThanOrEqual(14);
    expect(b.partie.joueur("j2").chaos?.dernierMauvais).toBe(MAUVAIS.includes(id));
    for (const p of pieces(b)) expect(p).toBeGreaterThanOrEqual(0);
  });
});

describe("les mauvais", () => {
  it("braquage : la moitié, 25 au plus, dans la Citerne", () => {
    const b = banc();
    installer(b, { j1: { pieces: 21 }, j2: { pieces: 200 } });
    expect(phrase(chaos(b, "braquage"))).toBe("Joueur1 se fait braquer et perd 11 pièces.");
    expect(b.partie.joueur("j1").pieces).toBe(10);
    expect(b.partie.s.citerne).toBe(CITERNE.depart + 11);
    chaos(b, "braquage", "j2");
    expect(b.partie.joueur("j2").pieces).toBe(175);
    installer(b, { j1: { pieces: 0 } });
    expect(possible(b, "braquage")).toBe(false);
  });

  it("impôt : un quart de chaque bourse, un seul versement à la Citerne", () => {
    const b = banc();
    installer(b, { j1: { pieces: 20 }, j2: { pieces: 1 }, j3: { pieces: 0 } });
    const evts = chaos(b, "impot");
    expect(phrase(evts)).toBe("Joueur1 déclenche l’impôt : la table perd 6 pièces en tout.");
    expect(pieces(b)).toEqual([15, 0, 0]);
    expect(evts.map((e) => e.type)).toEqual(["chaos", "pieces", "pieces", "citerne"]);
    expect(evts.at(-1)).toMatchObject({ delta: 6, total: CITERNE.depart + 6 });
  });

  it("bombe : 10 pièces à ceux qui sont à 5 cases ou moins, devant ou derrière, pas au-delà d’une navette", () => {
    const b = banc(sansEvenements(), 5);
    installer(b, {
      j1: { position: "P15", pieces: 30 },
      j2: { position: "P20", pieces: 30 }, // 5 cases devant
      j3: { position: "P10", pieces: 4 }, // 5 cases derrière
      j4: { position: "P21", pieces: 30 }, // 6 cases devant
      j5: { position: "P34", pieces: 30 }, // de l’autre côté de la navette de P13
    });
    const evts = chaos(b, "bombe");
    expect(phrase(evts)).toBe("La bombe de Joueur1 explose : 3 joueurs perdent 24 pièces en tout.");
    expect(pieces(b)).toEqual([20, 20, 0, 30, 30]);
    expect(evts.filter((e) => e.type === "citerne")).toHaveLength(1);
  });

  it("troc total : les deux bourses s’échangent en entier", () => {
    const b = banc();
    installer(b, { j1: { pieces: 50 }, j2: { pieces: 4 }, j3: { pieces: 50 } });
    const evts = chaos(b, "troc_total"); // j3 a autant que j1 : seul j2 change quelque chose
    expect(phrase(evts)).toBe("Joueur1 et Joueur2 échangent tout : Joueur1 passe de 50 à 4 pièces.");
    expect(pieces(b)).toEqual([4, 50, 50]);
    expect(evts.map((e) => e.type)).toEqual(["chaos", "scene", "pieces", "pieces"]);
    expect(evts[1]).toMatchObject({ nom: "echange_pieces", donnees: { joueurId: "j1", autreId: "j2", delta: -46 } });
    expect(b.partie.s.citerne).toBe(CITERNE.depart);
  });

  it("purge : tous les sacs de la table se vident", () => {
    const b = banc();
    installer(b, { j1: { inventaire: [] }, j2: { inventaire: ["ancre", "bouclier"] }, j3: { inventaire: ["de_double"] } });
    expect(phrase(chaos(b, "purge"))).toBe("Joueur1 déclenche la purge : les 3 objets de la table disparaissent.");
    expect(b.partie.s.joueurs.flatMap((j) => j.inventaire)).toEqual([]);
    expect(possible(b, "purge")).toBe(false);
  });

  it("Blink perdu : seulement avec un Blink, et jamais au dernier", () => {
    const b = banc();
    installer(b, { j1: { blinks: 2 }, j2: { blinks: 1 }, j3: { blinks: 1 } });
    installer(b, { j2: { pieces: 5 }, j3: { pieces: 1 } });
    expect([possible(b, "blink_perdu", "j1"), possible(b, "blink_perdu", "j2"), possible(b, "blink_perdu", "j3")]).toEqual([true, true, false]);
    expect(phrase(chaos(b, "blink_perdu"))).toBe("Joueur1 perd un Blink. Il lui en reste 1.");
    expect(b.partie.joueur("j1").blinks).toBe(1);
    installer(b, { j1: { blinks: 0, pieces: 90 } });
    expect(possible(b, "blink_perdu", "j1")).toBe(false);
  });

  it.each([["retour_depart", "D0"], ["recul", "P05"]])("%s : le pion part de P15 pour %s, sans effet d’arrivée ni duel", (id, vers) => {
    const b = banc(seulChaos(id));
    installer(b, { j1: { position: "P14", pieces: 9 }, j2: { position: vers, pieces: 9 } });
    lancerDeImpose(b, 1);
    avancerJusquaEtape(b, "fin", "j1");
    const suite = b.rec.evenements.filter((e) => ["chaos", "deplacement", "pieces", "duel"].includes(e.type));
    expect(suite.map((e) => e.type)).toEqual(["chaos", "deplacement"]);
    expect(b.partie.joueur("j1")).toMatchObject({ position: vers, pieces: 9 });
  });

  it("le Blink s’envole : il se pose ailleurs, après l’alerte", () => {
    const b = banc(seulChaos("blink_senvole"));
    installer(b, { j1: { position: "P14" } });
    lancerDeImpose(b, 1);
    avancerJusquaEtape(b, "fin", "j1");
    expect(b.rec.evenements.filter((e) => e.type === "chaos" || e.type === "blink_deplace").map((e) => e.type)).toEqual(["chaos", "blink_deplace"]);
    expect(b.partie.s.caseBlink).not.toBe("P20");
  });

  it("boulet : le prochain dé est divisé par deux, celui d’après non", () => {
    const b = banc(seulChaos("boulet"));
    installer(b, { j1: { position: "P14" } });
    lancerDeImpose(b, 1);
    avancerJusquaEtape(b, "fin", "j1");
    expect(b.partie.joueur("j1").tour.modif.ancre).toBe(true);
    b.partie.transaction(() => b.partie.aller("tour_joueur")); // son tour suivant, sans attendre les autres
    avancerJusquaTour(b, "j1");
    lancerDeImpose(b, 5);
    expect(evenementsDe(b, "de").at(-1)).toMatchObject({ valeurs: [5], total: 3 });
    expect(b.partie.joueur("j1").tour.modif.ancre).toBe(false);
  });
});

describe("les bons", () => {
  it("jackpot +25, pluie +10 pour tous", () => {
    const b = banc();
    installer(b, { j1: { pieces: 1 }, j2: { pieces: 2 }, j3: { pieces: 3 } });
    expect(phrase(chaos(b, "jackpot"))).toBe("Jackpot ! Joueur1 gagne 25 pièces.");
    expect(phrase(chaos(b, "pluie"))).toBe("Grâce à Joueur1, chaque joueur gagne 10 pièces.");
    expect(pieces(b)).toEqual([36, 12, 13]);
  });

  it("Robin des bois : 12 pièces au premier, ou ce qu’il a ; pas si l’on est premier soi-même", () => {
    const b = banc();
    installer(b, { j1: { pieces: 0 }, j2: { blinks: 1, pieces: 7 }, j3: { pieces: 90 } });
    expect(phrase(chaos(b, "robin"))).toBe("Joueur1 prend 7 pièces à Joueur2, premier du classement.");
    expect(pieces(b)).toEqual([7, 0, 90]);
    expect(possible(b, "robin")).toBe(false); // plus rien à prendre
    installer(b, { j2: { pieces: 30 } });
    chaos(b, "robin", "j3");
    expect(pieces(b)).toEqual([7, 18, 102]);
    expect(possible(b, "robin", "j2")).toBe(false);
  });

  it("Blink gratuit : jamais au premier, jamais au-delà de 4, et ce n’est pas un achat", () => {
    const b = banc();
    installer(b, { j1: { blinks: 0 }, j2: { blinks: 4, pieces: 5 }, j3: { blinks: 4, pieces: 9 } });
    expect(["j1", "j2", "j3"].map((id) => possible(b, "blink_cadeau", id))).toEqual([true, false, false]);
    expect(phrase(chaos(b, "blink_cadeau"))).toBe("Blink gratuit ! Joueur1 en a maintenant 1.");
    expect(b.partie.joueur("j1")).toMatchObject({ blinks: 1, stats: { blinksAchetes: 0 } });
    installer(b, { j1: { blinks: 3 }, j2: { blinks: 2 }, j3: { blinks: 0 } });
    expect(possible(b, "blink_cadeau", "j1")).toBe(false);
  });

  it("droit au Blink : 3 cases avant lui, jamais dessus, où qu’il soit", () => {
    const graphe = new GraphePlateau(PLATEAU_POTAGER_SATURNE);
    const b = banc();
    for (const blink of graphe.emplacementsBlink) {
      b.partie.s.caseBlink = blink;
      installer(b, { j1: { position: "P18" } });
      if (!possible(b, "teleport_blink")) continue; // déjà dessus
      b.partie.deplacementsForces = [];
      b.partie.transaction(() => REGISTRE_CHAOS.get("teleport_blink")!.preparer(contexte(b, "teleport_blink")).appliquer());
      const vers = b.partie.deplacementsForces[0]!.vers;
      expect(vers, blink).not.toBe(blink);
      expect(graphe.routes(vers, 3, "avant", new Set()).some((r) => r.at(-1) === blink), `${vers} > ${blink}`).toBe(true);
    }
  });

  it("colis : un objet secret, 10 pièces si le sac est plein", () => {
    const b = banc();
    installer(b, { j1: { inventaire: [] }, j2: { inventaire: ["ancre", "ancre", "ancre"], pieces: 8 } });
    const evts = chaos(b, "cadeau_mystere");
    expect(phrase(evts)).toBe("Joueur1 reçoit un objet surprise.");
    expect(evts.map((e) => e.type)).toContain("objet_gagne");
    expect(b.partie.joueur("j1").inventaire).toHaveLength(1);
    expect(phrase(chaos(b, "cadeau_mystere", "j2"))).toBe("Joueur2 a déjà 3 objets et gagne 10 pièces.");
    expect(b.partie.joueur("j2").pieces).toBe(18);
  });
});

describe("Bouclier : il arrête ce qui vise son porteur, pas ce qui touche une zone ou la table", () => {
  it("Robin ne prend rien au premier protégé, le troc choisit quelqu’un d’autre", () => {
    const b = banc();
    installer(b, { j1: { pieces: 2 }, j2: { pieces: 50 }, j3: { pieces: 20 } });
    b.partie.joueur("j2").tour.modif.bouclier = true;
    expect(possible(b, "robin")).toBe(false);
    for (let i = 0; i < 20; i++) {
      installer(b, { j1: { pieces: 2 }, j3: { pieces: 20 } });
      chaos(b, "troc_total");
      expect(pieces(b)).toEqual([20, 50, 2]);
    }
    b.partie.joueur("j3").tour.modif.bouclier = true;
    expect(possible(b, "troc_total")).toBe(false);
  });

  it("l’impôt et la bombe passent, et le Bouclier reste levé", () => {
    const b = banc();
    installer(b, { j1: { position: "P15", pieces: 20 }, j2: { position: "P16", pieces: 20 }, j3: { position: "P35", pieces: 0 } });
    b.partie.joueur("j2").tour.modif.bouclier = true;
    chaos(b, "impot");
    chaos(b, "bombe");
    expect(b.partie.joueur("j2")).toMatchObject({ pieces: 5, tour: { modif: { bouclier: true } } });
  });
});

describe("le tirage", () => {
  /** Part de mauvais sur beaucoup de premiers tirages, table remise en place à chaque fois. */
  function partMauvais(preparer: (b: Banc) => void, n = 3000): number {
    const b = tableComplete();
    const depart = JSON.stringify(b.partie.s.joueurs);
    let mauvais = 0;
    for (let i = 0; i < n; i++) {
      b.partie.s.joueurs = JSON.parse(depart) as EtatMoteur["joueurs"];
      preparer(b);
      const j2 = b.partie.joueur("j2");
      b.partie.transaction(() => REGISTRE_CASES.get("chaos")!.resoudre({ api: b.partie.api, joueur: j2, caseId: "P15" }));
      expect(j2.stats.chaosVisites).toBe(1);
      if (j2.chaos?.dernierMauvais) mauvais++;
    }
    return mauvais / n;
  }

  it("70 % de mauvais au premier tirage, même quand la plupart des mauvais ne sont pas possibles", () => {
    expect(partMauvais(() => {})).toBeCloseTo(0.7, 1);
    const pauvre = partMauvais((b) => installer(b, { j1: { pieces: 0, inventaire: [] }, j2: { pieces: 0, blinks: 0, inventaire: [] }, j3: { pieces: 0 } }));
    expect(pauvre).toBeCloseTo(0.7, 1);
  });

  it("en rattrapage, les bons passent devant (×1,4 contre ×0,6)", () => {
    const aide = partMauvais((b) => Object.assign(b.partie.s, { rattrapageActif: true, enRattrapage: ["j2"] }));
    expect(aide).toBeGreaterThan(0.45);
    expect(aide).toBeLessThan(0.55);
  });

  it("jamais deux mauvais de suite pour un même joueur, même après une reprise", () => {
    let b = tableComplete();
    const suite: boolean[] = [];
    for (let i = 0; i < 400; i++) {
      const j2 = b.partie.joueur("j2");
      Object.assign(j2, { pieces: 20 });
      b.partie.transaction(() => REGISTRE_CASES.get("chaos")!.resoudre({ api: b.partie.api, joueur: j2, caseId: "P15" }));
      suite.push(j2.chaos!.dernierMauvais === true);
      if (i === 200) {
        const etat = JSON.parse(JSON.stringify(b.partie.s)) as EtatMoteur;
        b = { ...b, partie: Partie.restaurer({ code: "ABCD", horloge: new HorlogeSimulee(), reglages: sansEvenements() }, etat, { attendreRetourHumain: true }) };
      }
    }
    expect(suite.filter(Boolean).length).toBeGreaterThan(100);
    expect(suite.some((m, i) => m && suite[i + 1])).toBe(false);
  });

  it("au dernier tour : ni prison, ni boulet, ni colis", () => {
    const b = tableComplete();
    b.partie.s.tour = b.partie.s.toursTotal;
    expect(IDS.filter((id) => !possible(b, id, "j2")).sort()).toEqual(["boulet", "cadeau_mystere", "prison"]);
  });
});

describe("prison", () => {
  function enPrison(): Banc {
    const b = banc(seulChaos("prison"));
    installer(b, { j1: { position: "P14" }, j2: { position: "P30" }, j3: { position: "P31" } });
    lancerDeImpose(b, 1);
    avancerJusquaEtape(b, "fin", "j1");
    return b;
  }

  it("le prochain tour saute, la table l’apprend, et celui d’après se joue", () => {
    const b = enPrison();
    expect(b.partie.etatPublic().joueurs.find((j) => j.id === "j1")!.effets).toContain("prison");
    const { s } = b.partie;
    avancerJusqua(b, () => s.tour === 8 && s.phase === "tour_joueur" && s.joueurActifId === "j1");
    const jets = evenementsDe(b, "de").length;
    expect(evenementsDe(b, "message").at(-1)!.texte).toBe("Joueur1 est en prison et passe son tour.");
    expect(() => b.partie.agir("j1", { type: "lancer_de" })).toThrow();
    avancerJusqua(b, () => s.joueurActifId === "j2", 20_000, 50);
    expect(evenementsDe(b, "de")).toHaveLength(jets);
    expect(b.partie.etatPublic().joueurs.find((j) => j.id === "j1")!.effets).not.toContain("prison");
    avancerJusqua(b, () => s.tour === 9 && s.phase === "tour_joueur" && s.joueurActifId === "j1" && s.etape === "choix");
  });

  it("sauvegarde pendant la prison : le tour saute une fois, pas deux", () => {
    const b = enPrison();
    avancerJusqua(b, () => b.partie.s.tour === 8 && b.partie.s.phase === "tour_joueur" && b.partie.s.joueurActifId === "j1");
    const etat = JSON.parse(JSON.stringify(b.partie.instantaneArret())) as EtatMoteur;
    const h = new HorlogeSimulee();
    const p = Partie.restaurer({ code: "ABCD", horloge: h, reglages: seulChaos("prison"), botsActifs: false }, etat);
    for (const n of [1, 2, 3]) p.rejoindre(`appareil-${n}`);
    for (let i = 0; i < 400 && p.s.joueurActifId !== "j2"; i++) h.avancer(50);
    expect(p.s.joueurActifId).toBe("j2");
    expect(p.joueur("j1").chaos?.prison).toBe(false);
  });
});

describe("un tour de plus", () => {
  it("un tour complet juste après, une seule fois d’affilée, puis le suivant", () => {
    const b = banc(seulChaos("rejoue"));
    installer(b, { j1: { position: "P14" }, j2: { position: "P30" }, j3: { position: "P31" } });
    const { s } = b.partie;
    lancerDeImpose(b, 1);
    avancerJusquaEtape(b, "fin", "j1");
    avancerJusquaTour(b, "j1");
    expect([s.tour, s.joueurActifId, b.partie.joueur("j1").chaos?.rejoue]).toEqual([7, "j1", true]);
    installer(b, { j1: { position: "P14" } }); // retombe sur le Chaos : rien ne peut sortir
    lancerDeImpose(b, 1);
    avancerJusqua(b, () => s.joueurActifId === "j2", 60_000, 50);
    expect(evenementsDe(b, "chaos")).toHaveLength(1);
    expect(evenementsDe(b, "tour_joueur").map((e) => e.joueurId)).toEqual(["j1", "j2"]);
    expect(b.partie.joueur("j1").chaos?.rejoue).toBe(false);
    expect(possible(b, "rejoue", "j1")).toBe(true);
  });
});
