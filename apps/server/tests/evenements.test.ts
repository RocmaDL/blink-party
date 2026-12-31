// Événements aléatoires du plateau : tirage, garde-fous, effets, choix aux téléphones, absents, reprise.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { PLATEAU_POTAGER_SATURNE, tourNouveaute, type DonneesSceneEvenement, type IdEvenement } from "@blink/shared";
import { REGISTRE_EVENEMENTS } from "../src/evenements/index.js";
import { quartierDe } from "../src/evenements/zones.js";
import { parserAction } from "../src/moteur/actions.js";
import { prixBlinkJoueur } from "../src/moteur/blink-moteur.js";
import { estTourEvenement, tirerEvenement } from "../src/moteur/evenements-moteur.js";
import { Partie } from "../src/moteur/partie.js";
import { GraphePlateau } from "../src/moteur/plateau.js";
import { REGLAGES } from "../src/moteur/reglages.js";
import { listeNavettesOuvertes } from "../src/moteur/route-moteur.js";
import type { EtatMoteur } from "../src/moteur/types.js";
import { avancerJusqua, avancerJusquaPhase, avancerJusquaTour, banc3, creerBanc, enregistreur, evenementsDe, installer, lancerDeImpose, seulEvenement, toutOuvert, type Banc } from "./aides.js";

const IDS = [...REGISTRE_EVENEMENTS.keys()];

/** Partie sur le Potager de Saturne où seul cet événement peut arriver, arrêtée à l’annonce du tour 2, avant le tirage. */
function auTour2(id: IdEvenement, options: { humains?: number; params?: Record<string, number> } = {}): Banc {
  const banc = banc3({
    humains: options.humains ?? 3,
    partie: { plateau: new GraphePlateau(PLATEAU_POTAGER_SATURNE), reglages: seulEvenement(id, { tour: 2, params: options.params }) },
  });
  avancerJusqua(banc, () => banc.partie.s.tour === 2 && banc.partie.s.phase === "annonce_tour");
  return banc;
}

function scenes(banc: Banc): DonneesSceneEvenement[] {
  return evenementsDe(banc, "scene").filter((e) => e.nom === "evenement").map((e) => e.donnees as unknown as DonneesSceneEvenement);
}

/** Avance jusqu’au tirage (l’événement est posé dans l’état). */
function tirer(banc: Banc): void {
  avancerJusqua(banc, () => (banc.partie.s.evenement ?? null) !== null, 60_000);
}

function jusquauChoix(banc: Banc): void {
  avancerJusqua(banc, () => banc.partie.s.evenement?.etape === "choix", 60_000);
}

function pieces(banc: Banc): number[] {
  return banc.partie.s.joueurs.map((j) => j.pieces);
}

describe("réglages et registre", () => {
  it("chaque événement a son entrée dans reglages.json, et réciproquement", () => {
    expect(Object.keys(REGLAGES.evenements.liste).sort()).toEqual([...IDS].sort());
    expect(IDS.length).toBeGreaterThanOrEqual(8);
    expect(IDS.length).toBeLessThanOrEqual(12);
  });

  it("les deux copies de reglages.json disent la même chose", () => {
    const lire = (chemin: string) => JSON.parse(readFileSync(fileURLToPath(new URL(chemin, import.meta.url)), "utf8")) as unknown;
    expect(lire("../src/moteur/reglages.json")).toEqual(lire("../../../game-design/simulation/reglages.json"));
  });

  it("les phrases se lisent d’un coup d’œil : 20 mots au plus, rappel de 8 mots au plus", () => {
    for (const id of IDS) {
      const banc = auTour2(id);
      installer(banc, { j1: { position: "P08", pieces: 60 }, j2: { position: "P16", pieces: 20 }, j3: { position: "P27", pieces: 0 } });
      tirer(banc);
      const e = banc.partie.s.evenement!;
      const mots = (t: string) => t.split(/\s+/).filter((m) => /[\p{L}\d]/u.test(m)).length;
      expect(mots(e.texte), e.texte).toBeLessThanOrEqual(20);
      expect(mots(e.rappel), e.rappel).toBeLessThanOrEqual(8);
      expect(e.texte).not.toMatch(/undefined|NaN| [:;?!]|'/);
    }
  });
});

describe("tirage", () => {
  it("le premier arrive avec les cases Chaos, un tour sur deux ensuite, rien au dernier", () => {
    const banc = banc3({ partie: { reglages: REGLAGES } });
    const p = banc.partie;
    const toursDe = (total: number): number[] => {
      p.s.toursTotal = total;
      return Array.from({ length: total }, (_, i) => i + 1).filter((t) => estTourEvenement(p, t));
    };
    expect(toursDe(8)).toEqual([5, 7]);
    expect(toursDe(12)).toEqual([8, 10]);
    for (let total = 6; total <= 12; total++) expect(toursDe(total)[0], `${total} tours`).toBe(tourNouveaute("chaos", total, PLATEAU_POTAGER_SATURNE));
  });

  it("plateau ouvert dès le départ : dès le deuxième tour", () => {
    const { partie } = banc3({ partie: { reglages: toutOuvert() } });
    partie.s.toursTotal = 8;
    expect([1, 2, 3, 4, 5, 6, 7, 8].filter((t) => estTourEvenement(partie, t))).toEqual([2, 4, 6]);
  });

  it("la fréquence, le premier tour et le dernier tour se règlent ; `actif: false` coupe tout", () => {
    const r = toutOuvert();
    Object.assign(r.evenements, { premier_tour: 3, tous_les: 1, dernier_tour: true });
    const banc = banc3({ partie: { reglages: r } });
    banc.partie.s.toursTotal = 6;
    expect([1, 2, 3, 4, 5, 6].filter((t) => estTourEvenement(banc.partie, t))).toEqual([3, 4, 5, 6]);
    r.evenements.actif = false;
    expect([1, 2, 3, 4, 5, 6].filter((t) => estTourEvenement(banc.partie, t))).toEqual([]);
  });

  it("un événement coupé n’est jamais tiré ; tous coupés, le tour se joue sans événement", () => {
    const r = structuredClone(REGLAGES);
    for (const e of Object.values(r.evenements.liste)) e.actif = false;
    const banc = banc3({ partie: { plateau: new GraphePlateau(PLATEAU_POTAGER_SATURNE), reglages: r } });
    banc.partie.s.tour = 2;
    expect(tirerEvenement(banc.partie)).toBeNull();
    r.evenements.liste["floraison"]!.actif = true;
    for (let i = 0; i < 20; i++) expect(tirerEvenement(banc.partie)?.id).toBe("floraison");
  });

  it("jamais deux fois le même tant qu’il en reste un autre", () => {
    // La partie la plus longue, 12 tours : deux tirages (8 et 10), les événements n’arrivant qu’avec le Chaos ; cinq sans évolution.
    for (const [evolution, tirages] of [[true, 2], [false, 5]] as const) {
      const reglages = structuredClone(REGLAGES);
      reglages.evolution.actif = evolution;
      const banc = creerBanc({ humains: 0, bots: 3, graine: 5, partie: { plateau: new GraphePlateau(PLATEAU_POTAGER_SATURNE), reglages } });
      banc.partie.definirDuree(banc.capitaine, 120);
      banc.partie.lancer(banc.capitaine);
      expect(banc.partie.s.toursTotal).toBe(12);
      avancerJusquaPhase(banc, "podium");
      const tires = scenes(banc).filter((d) => d.temps === "annonce").map((d) => d.id);
      expect(tires).toHaveLength(tirages);
      expect(new Set(tires).size).toBe(tires.length);
    }
  });

  it("dès trois Blinks chez un joueur, plus aucun événement ne facilite l’achat", () => {
    const banc = banc3({ partie: { plateau: new GraphePlateau(PLATEAU_POTAGER_SATURNE), reglages: REGLAGES } });
    banc.partie.s.tour = 2;
    installer(banc, { j1: { position: "P08", blinks: 3 }, j2: { position: "P16" }, j3: { position: "P27" } });
    const vus = new Set(Array.from({ length: 300 }, () => tirerEvenement(banc.partie)?.id));
    expect(vus).not.toContain("blink_brade");
    expect(vus).not.toContain("vote_blink");
    expect(vus.size).toBe(IDS.length - 2);
  });
});

describe("effets", () => {
  it("Panier garni : un objet pour chacun, 3 pièces si l’inventaire est plein", () => {
    const banc = auTour2("panier_garni");
    installer(banc, { j1: { pieces: 0, inventaire: [] }, j2: { pieces: 0, inventaire: ["ancre", "ancre", "ancre"] }, j3: { pieces: 0, inventaire: ["ancre"] } });
    avancerJusquaTour(banc, "j1");
    expect(banc.partie.s.joueurs.map((j) => j.inventaire.length)).toEqual([1, 3, 2]);
    expect(pieces(banc)).toEqual([0, 3, 0]);
    expect(banc.partie.s.evenement).toBeNull();
  });

  it("Grand départ : trois navettes pendant le tour, deux au tour suivant", () => {
    const banc = auTour2("grand_depart");
    expect(listeNavettesOuvertes(banc.partie)).toHaveLength(2);
    avancerJusquaTour(banc, "j3");
    expect(listeNavettesOuvertes(banc.partie)).toHaveLength(3);
    expect(banc.partie.etatPublic().plateau.navettesOuvertes).toHaveLength(3);
    avancerJusqua(banc, () => banc.partie.s.tour === 3);
    expect(listeNavettesOuvertes(banc.partie)).toHaveLength(2);
    expect(banc.partie.etatPublic().evenement).toBeNull();
  });

  it("Blink en promotion : 8 pièces de moins pour chacun, prix normal ensuite", () => {
    const banc = auTour2("blink_brade");
    installer(banc, { j2: { blinks: 1 } });
    const plein = banc.partie.s.joueurs.map((j) => prixBlinkJoueur(banc.partie, j));
    avancerJusquaTour(banc, "j1");
    expect(banc.partie.s.joueurs.map((j) => prixBlinkJoueur(banc.partie, j))).toEqual(plein.map((x) => x - 8));
    expect(banc.partie.etatPublic().joueurs[1]?.prixBlink).toBe((plein[1] as number) - 8);
    avancerJusqua(banc, () => banc.partie.s.tour === 3);
    expect(banc.partie.s.joueurs.map((j) => prixBlinkJoueur(banc.partie, j))).toEqual(plein);
  });

  it("Jour de trêve : une case rouge donne 4 pièces et ne compte pas comme case rouge", () => {
    const banc = auTour2("jour_bleu");
    // P06 est rouge : le pion part de P05 et fait 1.
    installer(banc, { j1: { position: "P05", pieces: 10 } });
    avancerJusquaTour(banc, "j1");
    const rouges = banc.partie.joueur("j1").stats.casesRouges;
    lancerDeImpose(banc, 1);
    avancerJusquaTour(banc, "j2");
    expect(banc.partie.graphe.type("P06")).toBe("rouge");
    expect(banc.partie.joueur("j1")).toMatchObject({ position: "P06", pieces: 14 });
    expect(banc.partie.joueur("j1").stats.casesRouges).toBe(rouges);
  });

  it("Floraison : +4 dans le quartier fleuri, rien ailleurs, et un quartier à portée de la moitié des joueurs", () => {
    const banc = auTour2("floraison");
    installer(banc, { j1: { position: "P05", pieces: 0 }, j2: { position: "P05", pieces: 0 }, j3: { position: "P25", pieces: 0 } });
    avancerJusquaTour(banc, "j1");
    const e = banc.partie.s.evenement!;
    expect(["potager", "observatoire"]).toContain(e.quartier);
    e.quartier = "potager";
    lancerDeImpose(banc, 3); // P08 : potager
    avancerJusquaTour(banc, "j2");
    expect(evenementsDe(banc, "pieces").filter((x) => x.joueurId === "j1" && x.raison === "floraison").map((x) => x.delta)).toEqual([4]);
    lancerDeImpose(banc, 6); // P11 : observatoire
    avancerJusquaTour(banc, "j3");
    expect(evenementsDe(banc, "pieces").some((x) => x.joueurId === "j2" && x.raison === "floraison")).toBe(false);
  });

  it("Colis perdu : au premier qui passe dessus, même sans s’y arrêter, et une seule fois", () => {
    const banc = auTour2("colis_perdu");
    installer(banc, { j1: { position: "P03", pieces: 0 }, j2: { position: "P03", pieces: 0 }, j3: { position: "P30", pieces: 0 } });
    avancerJusquaTour(banc, "j1");
    const e = banc.partie.s.evenement!;
    expect(e.cases).toHaveLength(1);
    e.cases = ["P05"];
    lancerDeImpose(banc, 4);
    avancerJusqua(banc, () => banc.partie.s.etape === "route" || banc.partie.s.joueurActifId === "j2");
    if (banc.partie.s.etape === "route") banc.partie.agir("j1", { type: "choisir_route", direction: "P04" });
    avancerJusquaTour(banc, "j2");
    expect(banc.partie.s.evenement).toBeNull();
    const gains = () => evenementsDe(banc, "pieces").filter((x) => x.raison === "colis perdu");
    expect(gains()).toMatchObject([{ joueurId: "j1", delta: 8 }]);
    expect(scenes(banc).filter((d) => d.temps === "effet")).toMatchObject([{ id: "colis_perdu", joueurs: ["j1"], cases: ["P05"] }]);
    lancerDeImpose(banc, 4);
    avancerJusqua(banc, () => banc.partie.s.tour === 3);
    expect(gains()).toHaveLength(1);
  });

  it("Colis perdu : à trois cases au moins de tout pion, puis retiré après deux tours", () => {
    const banc = auTour2("colis_perdu", { params: { distance_min: 3 } });
    installer(banc, { j1: { position: "P03" }, j2: { position: "P12" }, j3: { position: "P30" } });
    const { graphe } = banc.partie;
    tirer(banc);
    const colis = banc.partie.s.evenement!.cases![0]!;
    for (const j of banc.partie.s.joueurs) expect(graphe.distance(j.position!, colis)).toBeGreaterThanOrEqual(3);
    expect(colis).not.toBe(banc.partie.s.caseBlink);
    banc.partie.s.evenement!.cases = ["D0"]; // hors de portée : personne ne le ramasse
    avancerJusqua(banc, () => banc.partie.s.tour === 3 && banc.partie.s.phase === "tour_joueur");
    expect(banc.partie.s.evenement).not.toBeNull();
    avancerJusqua(banc, () => banc.partie.s.tour === 4);
    expect(banc.partie.s.evenement).toBeNull();
  });

  it("Grand arrosage : annoncé au tour 2, il frappe au tour 3 et s’arrête à 0 pièce", () => {
    const banc = auTour2("grand_arrosage");
    installer(banc, { j1: { position: "P05" }, j2: { position: "P08" }, j3: { position: "P19" } });
    avancerJusquaTour(banc, "j1");
    const e = banc.partie.s.evenement!;
    expect(e.etape).toBe("annonce");
    expect(banc.partie.etatPublic().evenement).toMatchObject({ id: "grand_arrosage", etape: "annonce", tourFin: 3 });
    expect(evenementsDe(banc, "pieces").some((x) => x.raison === "grand arrosage")).toBe(false);
    avancerJusqua(banc, () => banc.partie.s.tour === 3 && banc.partie.s.phase === "annonce_tour");
    const dedans = casesDe(banc, e.quartier!);
    const dehors = banc.partie.graphe.ids.find((c) => quartierDe(banc.partie.graphe, c) !== e.quartier)!;
    installer(banc, { j1: { position: dedans[0], pieces: 3 }, j2: { position: dedans[1], pieces: 20 }, j3: { position: dehors, pieces: 20 } });
    avancerJusquaTour(banc, "j1");
    expect(pieces(banc)).toEqual([0, 15, 22]);
    expect(banc.partie.s.evenement).toBeNull();
    // La scène explique avant que les pièces bougent.
    const lot = banc.rec.evenements.filter((x) => (x.type === "scene" && x.nom === "evenement" && x.tour === 3) || (x.type === "pieces" && x.raison === "grand arrosage"));
    expect(lot[0]?.type).toBe("scene");
  });

  it("Grand arrosage : jamais dans un quartier d’où un pion ne peut pas sortir", () => {
    const banc = auTour2("grand_arrosage");
    const p = banc.partie;
    // De P01, le potager est la seule issue possible, quel que soit le dé (P03 a une navette, fermée ici).
    installer(banc, { j1: { position: "D0" }, j2: { position: "D0" }, j3: { position: "P25" } });
    p.reglages.navettes_ouvertes = 0;
    for (let i = 0; i < 40; i++) expect(tirerEvenement(p)?.quartier).not.toBe("potager");
  });

  it("Vent dans le dos : deux dés pour le dernier seulement", () => {
    const banc = auTour2("vent_dans_le_dos");
    installer(banc, { j1: { pieces: 50 }, j2: { pieces: 30 }, j3: { pieces: 5 } });
    avancerJusqua(banc, () => banc.partie.s.tour === 3);
    const des = evenementsDe(banc, "de").filter((e) => e.tour === 2);
    expect(Object.fromEntries(des.map((d) => [d.joueurId, d.valeurs.length]))).toEqual({ j1: 1, j2: 1, j3: 2 });
    for (const d of des) expect(d.total).toBe(d.valeurs.reduce((a, b) => a + b, 0));
  });

  it("Vent dans le dos : pas tiré sans écart, ni en préréglage « Compétition »", () => {
    const banc = auTour2("vent_dans_le_dos");
    installer(banc, { j1: { pieces: 20 }, j2: { pieces: 18 }, j3: { pieces: 15 } });
    expect(tirerEvenement(banc.partie)).toBeNull();
    installer(banc, { j1: { pieces: 60 } });
    expect(tirerEvenement(banc.partie)?.joueurs).toEqual(["j3"]);
    banc.partie.s.preset = "competition";
    expect(tirerEvenement(banc.partie)).toBeNull();
  });

  it("Un dé pour tous : la même valeur pour tous, un Dé choisi y échappe", () => {
    const banc = auTour2("un_de_pour_tous");
    avancerJusquaTour(banc, "j1");
    const commun = banc.partie.s.evenement!.valeur!;
    expect(commun).toBeGreaterThanOrEqual(2);
    const autre = commun === 6 ? 1 : 6;
    banc.partie.joueur("j2").inventaire = ["de_choisi"];
    avancerJusquaTour(banc, "j2");
    banc.partie.agir("j2", { type: "utiliser_objet", objet: "de_choisi", valeur: autre });
    avancerJusqua(banc, () => banc.partie.s.tour === 3);
    const des = evenementsDe(banc, "de").filter((e) => e.tour === 2);
    expect(Object.fromEntries(des.map((d) => [d.joueurId, d.total]))).toEqual({ j1: commun, j2: autre, j3: commun });
  });

  it("la carte du téléphone connaît le dé que l’événement impose, avant même son tour", () => {
    const prochains = (banc: Banc) => Object.fromEntries(banc.partie.etatPublic().joueurs.map((j) => [j.id, j.prochainDe]));
    const vent = auTour2("vent_dans_le_dos");
    installer(vent, { j1: { pieces: 50 }, j2: { pieces: 30 }, j3: { pieces: 5 } });
    avancerJusquaTour(vent, "j1");
    expect(prochains(vent)).toEqual({ j1: undefined, j2: undefined, j3: { des: 2, connu: 0 } });
    const commun = auTour2("un_de_pour_tous");
    avancerJusquaTour(commun, "j1");
    const de = { des: 0, connu: commun.partie.s.evenement!.valeur };
    expect(prochains(commun)).toEqual({ j1: de, j2: de, j3: de });
  });
});

function casesDe(banc: Banc, quartier: string): string[] {
  return banc.partie.graphe.ids.filter((c) => c !== "D0" && quartierDe(banc.partie.graphe, c) === quartier);
}

describe("choix aux téléphones", () => {
  function citrouille(reponses: Record<string, string>): Banc {
    const banc = auTour2("citrouille_geante");
    installer(banc, { j1: { pieces: 0 }, j2: { pieces: 0 }, j3: { pieces: 0 } });
    jusquauChoix(banc);
    for (const [id, option] of Object.entries(reponses)) banc.partie.agir(id, { type: "repondre_evenement", option });
    return banc;
  }

  it("La citrouille géante : seul à oser, il prend 8 ; les autres gardent leurs 3", () => {
    const banc = citrouille({ j1: "tout_prendre", j2: "partager", j3: "partager" });
    avancerJusquaTour(banc, "j1");
    expect(pieces(banc)).toEqual([8, 3, 3]);
  });

  it("La citrouille géante : à deux gourmands, rien pour eux", () => {
    const banc = citrouille({ j1: "tout_prendre", j2: "tout_prendre", j3: "partager" });
    expect(scenes(banc).at(-1)).toMatchObject({ temps: "resultat", joueurs: ["j1", "j2"], reponses: { j1: "tout_prendre", j2: "tout_prendre", j3: "partager" } });
    avancerJusquaTour(banc, "j1");
    expect(pieces(banc)).toEqual([0, 0, 3]);
  });

  it("le téléphone reçoit l’action, une fois, et l’état public ne dévoile jamais une réponse", () => {
    const banc = citrouille({ j1: "tout_prendre" });
    const p = banc.partie;
    expect(p.etatPrive("j2")?.actionAttendue).toMatchObject({ type: "evenement", evenement: "citrouille_geante", titre: "La citrouille géante" });
    expect(p.etatPrive("j2")?.actionAttendue).toHaveProperty("options.length", 2);
    expect(p.etatPrive("j1")?.actionAttendue).toEqual({ type: "attente" });
    const pub = p.etatPublic();
    expect(pub.evenement).toMatchObject({ etape: "choix", repondu: ["j1"], attendus: 3 });
    expect(JSON.stringify(pub.evenement)).not.toContain("tout_prendre");
    expect(pub.joueurs.map((j) => j.aAgi)).toEqual([true, false, false]);
    expect(pub).toMatchObject({ phaseFinA: null, attente: { joueurs: ["j2", "j3"] } });
    expect(() => p.agir("j1", { type: "repondre_evenement", option: "partager" })).toThrow(/déjà répondu/);
    expect(() => p.agir("j2", { type: "repondre_evenement", option: "voler" })).toThrow(/n’existe pas/);
  });

  it("sans réponse, on attend ; le Capitaine passe, et le choix par défaut vaut réponse ; dès que tous ont répondu, on n’attend plus", () => {
    const lent = citrouille({ j1: "partager" });
    lent.horloge.avancer(10 * 60_000);
    expect(lent.partie.s.evenement?.etape).toBe("choix");
    lent.partie.passerAttente(lent.capitaine);
    expect(lent.partie.s.evenement?.etape).not.toBe("choix");
    avancerJusquaTour(lent, "j1");
    expect(pieces(lent)).toEqual([3, 3, 3]);
    const vif = citrouille({ j1: "partager", j2: "partager", j3: "partager" });
    expect(vif.partie.s.evenement?.etape).toBe("actif");
    expect(() => vif.partie.agir("j1", { type: "repondre_evenement", option: "partager" })).toThrow(/rien à choisir/);
  });

  it("un bot muet ne coupe pas la parole à ceux qui réfléchissent encore", () => {
    const banc = auTour2("citrouille_geante");
    const p = banc.partie;
    installer(banc, { j1: { pieces: 0 }, j2: { pieces: 0 }, j3: { pieces: 0 } });
    Object.assign(p, { botsActifs: true });
    p.joueur("j3").estBot = true;
    p.bots.planifierEtape = () => undefined; // en panne
    jusquauChoix(banc);
    p.agir("j1", { type: "repondre_evenement", option: "partager" });
    banc.horloge.avancer(60_000);
    expect(p.s.evenement?.etape).toBe("choix"); // j2 réfléchit toujours
    p.agir("j2", { type: "repondre_evenement", option: "tout_prendre" });
    banc.horloge.avancer(20_100);
    expect(p.s.evenement?.etape).not.toBe("choix"); // plus que le bot : on ne l’attend pas davantage
    avancerJusquaTour(banc, "j1");
    expect(pieces(banc)[1]).toBe(8);
  });

  it("un absent ne retient pas la table ; s’il revient à temps, il peut répondre", () => {
    const banc = citrouille({ j1: "partager" });
    banc.partie.deconnecter("j3");
    expect(banc.partie.s.evenement?.etape).toBe("choix"); // j2 est encore attendu
    banc.partie.rejoindre("appareil-3");
    expect(banc.partie.etatPrive("j3")?.actionAttendue).toMatchObject({ type: "evenement" });
    banc.partie.deconnecter("j3");
    banc.partie.agir("j2", { type: "repondre_evenement", option: "tout_prendre" });
    avancerJusquaTour(banc, "j1");
    expect(pieces(banc)).toEqual([3, 8, 3]);
  });

  it("un joueur qui quitte pendant le choix : son bot répond, la table n’attend personne d’autre", () => {
    const banc = auTour2("citrouille_geante");
    const bots = creerBanc({ humains: 3, partie: { plateau: new GraphePlateau(PLATEAU_POTAGER_SATURNE), reglages: seulEvenement("citrouille_geante", { tour: 1 }) } });
    bots.partie.lancer(bots.capitaine);
    jusquauChoix(bots);
    bots.partie.agir("j1", { type: "repondre_evenement", option: "partager" });
    bots.partie.agir("j2", { type: "repondre_evenement", option: "partager" });
    const debut = bots.horloge.maintenant();
    bots.partie.quitter("j3");
    avancerJusqua(bots, () => bots.partie.s.evenement?.etape !== "choix");
    expect(bots.horloge.maintenant() - debut).toBeLessThan(7000);
    banc.partie.arreter();
  });

  it("Le Blink déménage : la majorité l’emporte, et le Blink part dans ce quartier", () => {
    const banc = auTour2("vote_blink");
    jusquauChoix(banc);
    const e = banc.partie.s.evenement!;
    const avant = banc.partie.s.caseBlink;
    expect(e.options).toHaveLength(4); // cinq quartiers avec la Clairière, moins celui du Blink
    expect(e.options!.map((o) => o.id)).not.toContain(quartierDe(banc.partie.graphe, avant));
    const [a, b] = e.options!;
    banc.partie.agir("j1", { type: "repondre_evenement", option: b!.id });
    banc.partie.agir("j2", { type: "repondre_evenement", option: a!.id });
    banc.partie.agir("j3", { type: "repondre_evenement", option: b!.id });
    avancerJusquaTour(banc, "j1");
    expect(banc.partie.s.caseBlink).toBe(b!.caseId);
    expect(evenementsDe(banc, "blink_deplace").at(-1)).toMatchObject({ de: avant, vers: b!.caseId });
  });

  it("Le Blink déménage : aucune des cases proposées n’est à moins de cinq cases devant un joueur", () => {
    const banc = auTour2("vote_blink", { humains: 6 });
    tirer(banc);
    for (const o of banc.partie.s.evenement!.options!) {
      for (const j of banc.partie.s.joueurs) expect(banc.partie.graphe.distance(j.position!, o.caseId!)).toBeGreaterThanOrEqual(5);
    }
  });

  it("Le Blink déménage : sans aucun vote, il reste", () => {
    const banc = auTour2("vote_blink");
    jusquauChoix(banc);
    const avant = banc.partie.s.caseBlink;
    avancerJusquaTour(banc, "j1");
    expect(banc.partie.s.caseBlink).toBe(avant);
  });

  it("le message réseau est vérifié", () => {
    expect(parserAction({ type: "repondre_evenement", option: "partager" })).toEqual({ type: "repondre_evenement", option: "partager" });
    expect(() => parserAction({ type: "repondre_evenement" })).toThrow();
    expect(() => parserAction({ type: "repondre_evenement", option: "x".repeat(41) })).toThrow();
  });
});

describe("reprise après un redémarrage", () => {
  function reprendre(banc: Banc): Banc {
    const etat = banc.partie.instantaneArret();
    banc.partie.arreter();
    const { ecouteur, rec } = enregistreur();
    const partie = Partie.restaurer({ code: "ABCD", horloge: banc.horloge, ecouteur, reglages: banc.partie.reglages, botsActifs: false }, JSON.parse(JSON.stringify(etat)) as EtatMoteur);
    for (let i = 1; i <= 3; i++) partie.rejoindre(`appareil-${i}`);
    return { ...banc, partie, rec };
  }

  it("arrêt pendant le choix : le même événement est reposé, au même tour, sans gain en double", () => {
    const banc = auTour2("citrouille_geante");
    installer(banc, { j1: { pieces: 0 }, j2: { pieces: 0 }, j3: { pieces: 0 } });
    const avant = JSON.parse(JSON.stringify(banc.partie.instantaneArret())) as EtatMoteur;
    jusquauChoix(banc);
    banc.partie.agir("j1", { type: "repondre_evenement", option: "tout_prendre" });
    const apres = reprendre(banc);
    expect(avant.phase).toBe("annonce_tour");
    jusquauChoix(apres);
    expect(apres.partie.s.tour).toBe(2);
    expect(apres.partie.s.evenementsVus).toEqual(["citrouille_geante"]);
    const p0 = pieces(apres);
    for (const id of ["j1", "j2", "j3"]) apres.partie.agir(id, { type: "repondre_evenement", option: "partager" });
    avancerJusquaTour(apres, "j1");
    expect(pieces(apres)).toEqual(p0.map((x) => x + 3));
  });

  it("arrêt pendant le tour d’un joueur : l’effet en cours est encore là", () => {
    const banc = auTour2("un_de_pour_tous");
    avancerJusquaTour(banc, "j2");
    const valeur = banc.partie.s.evenement!.valeur;
    const apres = reprendre(banc);
    avancerJusquaTour(apres, "j2");
    expect(apres.partie.etatPublic().evenement).toMatchObject({ id: "un_de_pour_tous", valeur });
    avancerJusqua(apres, () => apres.partie.s.joueurActifId === "j3");
    expect(evenementsDe(apres, "de").at(-1)?.total).toBe(valeur);
  });

  it("le même tirage après reprise : l’aléa sauvegardé redonne le même événement", () => {
    const r = toutOuvert();
    const banc = banc3({ graine: 7, partie: { plateau: new GraphePlateau(PLATEAU_POTAGER_SATURNE), reglages: r } });
    avancerJusqua(banc, () => banc.partie.s.tour === 2 && banc.partie.s.phase === "annonce_tour");
    tirer(banc);
    const premier = banc.partie.s.evenement!;
    const apres = reprendre(banc);
    tirer(apres);
    expect(apres.partie.s.evenement).toMatchObject({ id: premier.id, texte: premier.texte });
  });

  it("un instantané d’avant les événements se charge sans erreur", () => {
    const banc = auTour2("floraison");
    const etat = JSON.parse(JSON.stringify(banc.partie.instantaneArret())) as Partial<EtatMoteur>;
    delete etat.evenement;
    delete etat.evenementsVus;
    const partie = Partie.restaurer({ code: "ABCD", horloge: banc.horloge, reglages: banc.partie.reglages }, etat as EtatMoteur);
    expect(partie.s.evenement ?? null).toBeNull();
    expect(partie.s.evenementsVus).toEqual([]);
    partie.arreter();
  });
});

describe("parties entières avec des bots", () => {
  it("40 parties : jamais bloquées, jamais de négatif, les 11 événements passent, un seul à la fois", { timeout: 240_000 }, () => {
    const erreurs = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const vus = new Set<string>();
    for (let graine = 1; graine <= 40; graine++) {
      const n = 3 + (graine % 6);
      const banc = creerBanc({ humains: 0, bots: n - 1, graine, partie: { plateau: new GraphePlateau(PLATEAU_POTAGER_SATURNE), reglages: REGLAGES } });
      banc.partie.definirDuree(banc.capitaine, 60);
      banc.partie.lancer(banc.capitaine);
      avancerJusquaPhase(banc, "podium");
      const annonces = scenes(banc).filter((d) => d.temps === "annonce");
      for (const d of annonces) vus.add(d.id);
      const tours = evenementsDe(banc, "scene").filter((e) => e.nom === "evenement" && (e.donnees as { temps?: string }).temps === "annonce").map((e) => e.tour);
      const premier = tourNouveaute("chaos", banc.partie.s.toursTotal, banc.partie.graphe.plateau);
      expect(tours.every((t) => t >= premier && (t - premier) % 2 === 0 && t < banc.partie.s.toursTotal)).toBe(true);
      expect(banc.rec.etats.every((e) => e.joueurs.every((j) => j.pieces >= 0 && j.blinks >= 0))).toBe(true);
      expect(banc.partie.s.fin?.classement).toHaveLength(n);
    }
    expect([...vus].sort()).toEqual([...IDS].sort());
    expect(erreurs).not.toHaveBeenCalled();
    erreurs.mockRestore();
  });
});
