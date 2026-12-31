// Lot P2 (serveur) : phase d’introduction (le film, puis le dé d’ordre ; votes et télé : presentation.test.ts), dé d’ordre recalé sur le nombre de joueurs, registre des notions.
import { describe, expect, it } from "vitest";
import { DUREES_MINUTES, PRESENTATIONS, dureeMs, type EtatPublic } from "@blink/shared";
import { attendreTele } from "../src/moteur/synchro-tele.js";
import { HorlogeSimulee } from "../src/moteur/horloge.js";
import { dureeRevelationOrdreMs } from "../src/moteur/ordre-passage.js";
import { Partie } from "../src/moteur/partie.js";
import { NOTIONS, dureeRepliqueMs, passages, presenterNotion } from "../src/moteur/notions.js";
import { MARGE_FILM_MS } from "../src/moteur/presentation-moteur.js";
import { REGLAGES, TOURS_MAX, TOURS_MIN, dureeTourSecondes, toursPour } from "../src/moteur/reglages.js";
import type { EtatMoteur } from "../src/moteur/types.js";
import { avancerJusquaEtape, banc3, creerBanc, entrerALaHalte, evenementsDe, installer, lancerDeImpose, type Banc } from "./aides.js";

function etatPublic(banc: Banc): EtatPublic {
  const e = banc.rec.etats.at(-1);
  if (!e) throw new Error("aucun état public diffusé");
  return e;
}

/** Durée de l’astuce à la télé : celle de sa voix. */
const dureeNotion = (id: string, rappel = false): number => dureeRepliqueMs(`notion.${id}${rappel ? ".rappel" : ""}`, NOTIONS[id]![rappel ? "rappel" : "texte"]);

function benchIntro(humains = 3, bots = 0): Banc {
  const banc = creerBanc({ humains, bots, introduction: true, partie: { botsActifs: false } });
  banc.partie.definirIntroduction(banc.capitaine, true);
  banc.partie.lancer(banc.capitaine);
  return banc;
}

describe("réglage « Introduction »", () => {
  it("est actif par défaut et public", () => {
    const banc = new Partie({ code: "ABCD", horloge: new HorlogeSimulee() });
    expect(banc.s.introductionActive).toBe(true);
    const b = creerBanc({ humains: 2, introduction: true });
    b.partie.definirIntroduction(b.capitaine, true);
    expect(etatPublic(b).reglages.introduction).toBe(true);
  });

  it("le Capitaine le coupe dans le lobby ; un autre joueur ou une autre phase sont refusés", () => {
    const banc = creerBanc({ humains: 3, introduction: true });
    banc.partie.definirIntroduction(banc.capitaine, false);
    expect(etatPublic(banc).reglages.introduction).toBe(false);
    expect(() => banc.partie.definirIntroduction("j2", true)).toThrow(/Capitaine/);
    expect(() => banc.partie.definirIntroduction(banc.capitaine, "oui")).toThrow();
    banc.partie.lancer(banc.capitaine);
    expect(() => banc.partie.definirIntroduction(banc.capitaine, true)).toThrow(/commencé/);
  });

  it("désactivé : « lancer » va directement au dé d’ordre", () => {
    const banc = creerBanc({ humains: 3, introduction: true });
    banc.partie.definirIntroduction(banc.capitaine, false);
    banc.partie.lancer(banc.capitaine);
    expect(banc.partie.s.phase).toBe("ordre_passage");
    expect(etatPublic(banc).introduction).toBeNull();
  });
});

describe("phase d’introduction", () => {
  it("« lancer » joue le film « Le but du jeu », puis le dé d’ordre : ni « Tous prêts ? », ni visite", () => {
    const banc = benchIntro();
    banc.partie.teleArrivee();
    expect(etatPublic(banc)).toMatchObject({ phase: "introduction", introduction: { etape: "regles", prets: [] }, presentation: { id: "intro" } });
    banc.partie.telePresentation("intro", "finie");
    expect(banc.partie.s.phase).toBe("ordre_passage");
    expect(etatPublic(banc).introduction).toBeNull();
    expect(evenementsDe(banc, "scene").filter((e) => e.nom === "visite_plateau")).toEqual([]);
  });

  it("« Passer » : le Capitaine passe l’introduction pour tout le monde (et seulement lui)", () => {
    const banc = benchIntro();
    banc.horloge.avancer(1000);
    expect(() => banc.partie.introPasser("j2")).toThrow(/Capitaine/);
    expect(banc.partie.s.phase).toBe("introduction");
    banc.partie.introPasser(banc.capitaine);
    expect(banc.partie.s.phase).toBe("ordre_passage");
    // Le film abandonné ne revient pas déranger le dé d’ordre.
    banc.partie.telePresentation("intro", "finie");
    banc.horloge.avancer(10_000);
    expect(banc.partie.s.phase).toBe("ordre_passage");
    expect(etatPublic(banc).presentation).toBeNull();
  });

  it("« Passer » hors introduction est refusé", () => {
    const banc = creerBanc({ humains: 3, introduction: true });
    expect(() => banc.partie.introPasser(banc.capitaine)).toThrow();
    banc.partie.definirIntroduction(banc.capitaine, false);
    banc.partie.lancer(banc.capitaine);
    expect(() => banc.partie.introPasser(banc.capitaine)).toThrow(/introduction/);
  });

  it("un joueur arrivé pendant l’introduction lance son dé d’ordre avec les autres, une fois son profil validé", () => {
    const banc = benchIntro();
    banc.horloge.avancer(1000);
    const r = banc.partie.rejoindre("appareil-retard");
    expect(r.joueurId).not.toBeNull();
    // Sans profil, il ne retient pas le film ; profil validé, sa voix compte.
    expect(etatPublic(banc).presentation?.attendus).toBe(3);
    const j = banc.partie.joueur(r.joueurId as string);
    banc.partie.definirProfil(j.id, { pseudo: "Retard", astre: j.astre, couleur: j.couleur });
    expect(etatPublic(banc).presentation?.attendus).toBe(4);
    banc.partie.introPasser(banc.capitaine);
    expect(banc.partie.s.ordreAttendus).toContain(r.joueurId);
    expect(banc.partie.s.ordreAttendus).toHaveLength(4);
  });

  it("un joueur arrivé pendant l’introduction sans profil ne lance pas le dé d’ordre", () => {
    const banc = benchIntro();
    const r = banc.partie.rejoindre("appareil-sans-profil");
    banc.partie.introPasser(banc.capitaine);
    expect(banc.partie.s.ordreAttendus).not.toContain(r.joueurId);
    expect(banc.partie.s.ordreAttendus).toHaveLength(3);
    // Il valide son profil pendant le dé d’ordre : il lance avec les autres.
    const j = banc.partie.joueur(r.joueurId as string);
    banc.partie.definirProfil(j.id, { pseudo: "Tardif", astre: j.astre, couleur: j.couleur });
    expect(banc.partie.s.ordreAttendus).toContain(r.joueurId);
  });

  it("reprise après redémarrage : le film recommence, et la partie avance même si personne ne revient", () => {
    const banc = benchIntro();
    banc.horloge.avancer(1000);
    const etat = JSON.parse(JSON.stringify(banc.partie.instantaneArret())) as EtatMoteur;
    const h = new HorlogeSimulee();
    const reprise = Partie.restaurer({ code: "ABCD", horloge: h }, etat);
    expect(["introduction", "ordre_passage"]).toContain(reprise.s.phase);
    h.avancer(60_000);
    expect(reprise.s.phase).not.toBe("introduction");
  });

  it("migration : un instantané ancien, avec l’étape « prets » et sans les champs des films, se charge", () => {
    const banc = creerBanc({ humains: 2 });
    const etat = JSON.parse(JSON.stringify(banc.partie.instantaneArret())) as Record<string, unknown>;
    for (const cle of ["introductionActive", "presentation", "presentationsVues", "souvenirs", "notionsVues", "notionEnCours"]) delete etat[cle];
    etat["intro"] = { etape: "prets", prets: ["j1"] };
    const reprise = Partie.restaurer({ code: "ABCD", horloge: new HorlogeSimulee() }, etat as unknown as EtatMoteur);
    expect(reprise.s).toMatchObject({ introductionActive: true, presentation: null, presentationsVues: [], souvenirs: null, notionsVues: [] });
  });

  it("des bots et un absent : l’introduction n’attend personne", () => {
    const banc = creerBanc({ humains: 1, bots: 2, introduction: true });
    banc.partie.lancer(banc.capitaine);
    banc.partie.deconnecter(banc.capitaine);
    banc.horloge.avancer(60_000);
    expect(banc.partie.s.phase).not.toBe("introduction");
  });
});

describe("budget de durée", () => {
  it("le film et la révélation de l’ordre tiennent dans les 2 min de règles des 420 s hors tours", () => {
    // Lancer son dé d’ordre n’a pas de délai : seul ce qui est chronométré se compte.
    const film = (PRESENTATIONS["intro"]!.dureeMs + MARGE_FILM_MS) / 1000;
    expect(film + dureeRevelationOrdreMs(8, false) / 1000).toBeLessThanOrEqual(120);
    expect(REGLAGES.duree.ouverture_et_fin_s).toBe(420);
  });

  it("le nombre de tours ne dépend pas de l’introduction", () => {
    for (const n of [3, 5, 8]) {
      for (const minutes of DUREES_MINUTES) {
        expect(toursPour(minutes, n)).toBe(Math.min(TOURS_MAX, Math.max(TOURS_MIN, Math.floor((minutes * 60 - 420) / dureeTourSecondes(n) + 0.5))));
      }
    }
    const a = creerBanc({ humains: 3, introduction: true });
    a.partie.definirIntroduction(a.capitaine, true);
    a.partie.lancer(a.capitaine);
    const b = creerBanc({ humains: 3, introduction: true });
    b.partie.definirIntroduction(b.capitaine, false);
    b.partie.lancer(b.capitaine);
    expect(a.partie.s.toursTotal).toBe(b.partie.s.toursTotal);
  });
});

describe("dé d’ordre : durées prévues selon le nombre de joueurs", () => {
  it("de + N × ordre_par_joueur + ordre_liste (ordre définitif), de + N × ordre_par_joueur + annonce_joueur (égalité)", () => {
    expect(dureeRevelationOrdreMs(8, false)).toBe(11_600);
    expect(dureeRevelationOrdreMs(3, false)).toBe(3000 + 3 * 700 + 3000);
    expect(dureeRevelationOrdreMs(8, true)).toBe(3000 + 5600 + 2500);
    expect(dureeRevelationOrdreMs(8, false)).toBeLessThan(12_000);
  });

  it("l’attente de la télé suit N : l’ordre définitif part après de + N × 0,7 + 3 s", () => {
    for (const n of [3, 5]) {
      const banc = creerBanc({ humains: n, introduction: true, partie: { botsActifs: false } });
      banc.partie.definirIntroduction(banc.capitaine, false);
      banc.partie.lancer(banc.capitaine);
      // Dés tous différents grâce à un tirage imposé 1..n (n ≤ 6).
      const valeurs = Array.from({ length: n }, (_, i) => i + 1);
      const rng = banc.partie.rng;
      rng.entier = () => valeurs.shift() ?? 1;
      for (const id of [...banc.partie.s.ordreAttendus]) banc.partie.agir(id, { type: "lancer_de" });
      const attendu = 3000 + n * 700 + 3000;
      banc.horloge.avancer(attendu - 100);
      expect(banc.partie.s.phase).toBe("ordre_passage");
      banc.horloge.avancer(200);
      expect(banc.partie.s.phase).toBe("annonce_tour");
    }
  });

  it("la valeur tirée est envoyée au joueur (vue privée) et « aAgi » reflète « a lancé »", () => {
    const banc = creerBanc({ humains: 3, introduction: true, partie: { botsActifs: false } });
    banc.partie.definirIntroduction(banc.capitaine, false);
    banc.partie.lancer(banc.capitaine);
    const aAgi = (id: string): boolean => etatPublic(banc).joueurs.find((j) => j.id === id)?.aAgi ?? false;
    const prive = (id: string) => banc.rec.prives.get(id)?.at(-1);
    expect(aAgi("j1")).toBe(false);
    expect(prive("j1")?.deTire ?? null).toBeNull();
    banc.partie.agir("j1", { type: "lancer_de" });
    const jet = banc.partie.s.ordreJets["j1"]?.at(-1);
    expect(jet).toBeGreaterThanOrEqual(1);
    expect(prive("j1")?.deTire).toBe(jet);
    expect(aAgi("j1")).toBe(true);
    expect(aAgi("j2")).toBe(false);
  });
});

describe("registre des notions", () => {
  it("une astuce dure le temps de sa voix, et son rappel est plus court", () => {
    for (const [id, n] of Object.entries(NOTIONS)) {
      expect(dureeNotion(id), id).toBeGreaterThan(1000);
      expect(dureeNotion(id), id).toBeLessThanOrEqual(11_000);
      expect(n.rappel.split(" ").length, id).toBeLessThan(n.texte.split(" ").length);
    }
    // Sans voix : 2 s et 0,35 s par mot, 7 s au plus.
    expect(dureeRepliqueMs("inconnue", "un deux trois quatre")).toBe(3400);
    expect(dureeRepliqueMs("inconnue", Array.from({ length: 40 }, () => "mot").join(" "))).toBe(7000);
  });

  it("les notions minimales du contrat existent", () => {
    for (const id of ["blink", "station", "navette", "chaos", "objets", "rattrapage", "blinks_filants"]) expect(NOTIONS[id]).toBeDefined();
  });

  it("première fois : la phrase entière ; deuxième : son rappel ; ensuite, plus rien", () => {
    const banc = banc3({ notions: true });
    const p = banc.partie;
    p.s.notionsVues = [];
    p.transaction(() => {
      expect(presenterNotion(p, "chaos")).toBe(dureeNotion("chaos"));
      attendreTele(p, [], 0, () => undefined); // clôt le lot
    });
    expect(etatPublic(banc).notion).toEqual({ notion: "chaos", texte: NOTIONS["chaos"]!.texte, premiere: true });
    expect(evenementsDe(banc, "notion").at(-1)).toMatchObject({ notion: "chaos", premiere: true, dureeMs: dureeNotion("chaos") });
    p.transaction(() => {
      presenterNotion(p, "chaos");
      attendreTele(p, [], 0, () => undefined);
    });
    expect(evenementsDe(banc, "notion").at(-1)).toMatchObject({ texte: NOTIONS["chaos"]!.rappel, premiere: false, dureeMs: dureeNotion("chaos", true) });
    const avant = evenementsDe(banc, "notion").length;
    p.transaction(() => expect(presenterNotion(p, "chaos")).toBe(0));
    expect(evenementsDe(banc, "notion")).toHaveLength(avant);
    expect(passages(p, "chaos")).toBe(2);
  });

  it("une seule notion par lot d’événements : la seconde attend sa prochaine occurrence", () => {
    const banc = banc3({ notions: true });
    const p = banc.partie;
    p.s.notionsVues = [];
    const avant = evenementsDe(banc, "notion").length;
    p.transaction(() => {
      expect(presenterNotion(p, "chaos")).toBeGreaterThan(0);
      expect(presenterNotion(p, "objets")).toBe(0);
      attendreTele(p, [], 0, () => undefined); // clôt le lot
    });
    expect(passages(p, "objets")).toBe(0);
    expect(evenementsDe(banc, "notion")).toHaveLength(avant + 1);
    p.transaction(() => expect(presenterNotion(p, "objets")).toBeGreaterThan(0));
    expect(passages(p, "objets")).toBe(1);
    expect(evenementsDe(banc, "notion")).toHaveLength(avant + 2);
  });

  it("l’attente de la télé est allongée de la durée de lecture, et la télé acquitte la notion", () => {
    const banc = banc3({ notions: true });
    const p = banc.partie;
    const dure = dureeNotion("station");
    let sortie = 0;
    p.transaction(() => {
      presenterNotion(p, "station");
      attendreTele(p, [], 1000, () => sortie++);
    });
    banc.horloge.avancer(1000 + dure - 100);
    expect(sortie).toBe(0);
    banc.horloge.avancer(200);
    expect(sortie).toBe(1);
    // Avec une télé : elle acquitte l’événement de notion, sans attendre la durée prévue.
    p.teleArrivee();
    p.transaction(() => {
      presenterNotion(p, "station");
      attendreTele(p, [], 1000, () => sortie++);
    });
    banc.horloge.avancer(500);
    p.teleFini([evenementsDe(banc, "notion").at(-1)!.id]);
    expect(sortie).toBe(2);
  });

  it("première Station : la notion se lit avant l’ouverture de la fenêtre d’achat", () => {
    const banc = banc3();
    const p = banc.partie;
    p.s.notionsVues = Object.keys(NOTIONS).filter((n) => n !== "station");
    p.s.caseBlink = "A1";
    installer(banc, { j1: { position: "A2", pieces: 30 } });
    lancerDeImpose(banc, 6);
    avancerJusquaEtape(banc, "route", "j1");
    p.agir("j1", { type: "choisir_route", direction: "A4" });
    entrerALaHalte(banc);
    expect(p.s.station?.ouverte).toBe(false);
    expect(etatPublic(banc).notion).toMatchObject({ notion: "station", premiere: true });
    const dure = dureeNotion("station");
    banc.horloge.avancer(dure - 100);
    expect(p.s.station?.ouverte).toBe(false);
    banc.horloge.avancer(200);
    expect(p.s.station?.ouverte).toBe(true);
    expect(passages(p, "station")).toBe(1);
    expect(evenementsDe(banc, "notion").filter((e) => e.notion === "station")).toHaveLength(1);
  });

  it("Station sans rien à acheter : ni halte ni astuce, le tour continue", () => {
    const banc = banc3();
    const p = banc.partie;
    p.s.notionsVues = Object.keys(NOTIONS).filter((n) => n !== "station");
    p.s.caseBlink = "A1";
    installer(banc, { j1: { position: "A2", pieces: 0 } });
    lancerDeImpose(banc, 6);
    avancerJusquaEtape(banc, "route", "j1");
    p.agir("j1", { type: "choisir_route", direction: "A4" });
    for (let i = 0; i < 1200 && p.s.joueurActifId === "j1"; i++) {
      expect(["halte", "station"]).not.toContain(p.s.etape);
      banc.horloge.avancer(50);
    }
    expect(p.s.joueurActifId).not.toBe("j1");
    expect(evenementsDe(banc, "notion").some((e) => e.notion === "station")).toBe(false);
    expect(passages(p, "station")).toBe(0);
  });

  it("l’annonce du premier tour ne donne aucune astuce : chacune attend ce dont elle parle", () => {
    const banc = banc3({ notions: true });
    expect(evenementsDe(banc, "notion")).toEqual([]);
    expect(etatPublic(banc).notion).toBeNull();
  });

  it("le registre est vidé au lancement d’une nouvelle partie", () => {
    const banc = creerBanc({ humains: 3, introduction: true });
    banc.partie.definirIntroduction(banc.capitaine, false);
    banc.partie.s.notionsVues = ["blink"];
    banc.partie.lancer(banc.capitaine);
    expect(banc.partie.s.notionsVues).toEqual([]);
  });

  it("clés de rythme du contrat", () => {
    expect(dureeMs("ordre_par_joueur")).toBe(700);
    expect(dureeMs("ordre_liste")).toBe(3000);
  });
});
