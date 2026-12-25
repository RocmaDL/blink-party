// Lot P2 (serveur) : phase d’introduction, dé d’ordre recalé sur le nombre de joueurs, registre des notions.
import { describe, expect, it } from "vitest";
import { DUREES_MINUTES, RYTHME, dureeMs, type EtatPublic } from "@blink/shared";
import { attendreTele } from "../src/moteur/synchro-tele.js";
import { HorlogeSimulee } from "../src/moteur/horloge.js";
import { dureeRevelationOrdreMs } from "../src/moteur/ordre-passage.js";
import { Partie } from "../src/moteur/partie.js";
import { NOTIONS, dureeLectureMs, notionVue, presenterNotion, presenterNotionSiNouvelle } from "../src/moteur/notions.js";
import { REGLAGES, dureeTourSecondes, toursPour } from "../src/moteur/reglages.js";
import type { EtatMoteur } from "../src/moteur/types.js";
import { avancerJusquaEtape, banc3, creerBanc, evenementsDe, installer, lancerDeImpose, type Banc } from "./aides.js";

function etatPublic(banc: Banc): EtatPublic {
  const e = banc.rec.etats.at(-1);
  if (!e) throw new Error("aucun état public diffusé");
  return e;
}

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
  it("« lancer » entre en introduction, étape « regles » de 20 s", () => {
    const banc = benchIntro();
    const e = etatPublic(banc);
    expect(e.phase).toBe("introduction");
    expect(e.introduction).toEqual({ etape: "regles", prets: [] });
    expect(e.phaseFinA).toBe(banc.horloge.maintenant() + 20_000);
    expect(RYTHME.intro_regles).toBe(20);
  });

  it("regles → prets à 20 s, puis visite à 30 s de plus si personne n’appuie", () => {
    const banc = benchIntro();
    banc.horloge.avancer(19_900);
    expect(etatPublic(banc).introduction?.etape).toBe("regles");
    banc.horloge.avancer(200);
    const prets = etatPublic(banc);
    expect(prets.introduction?.etape).toBe("prets");
    expect(prets.phaseFinA).toBe(banc.horloge.maintenant() + 30_000 - 100);
    banc.horloge.avancer(30_000);
    expect(etatPublic(banc).introduction?.etape).toBe("visite");
  });

  it("sortie anticipée de « prets » quand tous les humains connectés sont prêts", () => {
    const banc = benchIntro();
    banc.horloge.avancer(20_000);
    banc.partie.introPret("j1");
    banc.partie.introPret("j2");
    expect(etatPublic(banc).introduction).toEqual({ etape: "prets", prets: ["j1", "j2"] });
    banc.partie.introPret("j2"); // sans effet la seconde fois
    banc.partie.introPret("j3");
    expect(etatPublic(banc).introduction?.etape).toBe("visite");
  });

  it("un « Je suis prêt » tardif (visite commencée ou introduction passée) est ignoré sans erreur", () => {
    const banc = benchIntro();
    banc.horloge.avancer(20_000);
    banc.horloge.avancer(30_000);
    expect(etatPublic(banc).introduction?.etape).toBe("visite");
    expect(() => banc.partie.introPret("j1")).not.toThrow();
    banc.partie.introPasser(banc.capitaine);
    expect(banc.partie.s.phase).toBe("ordre_passage");
    expect(() => banc.partie.introPret("j2")).not.toThrow();
  });

  it("« Je suis prêt » est refusé pendant les règles", () => {
    const banc = benchIntro();
    expect(() => banc.partie.introPret("j1")).toThrow(/prêt/);
  });

  it("les bots et les absents comptent comme prêts", () => {
    const banc = benchIntro(2, 2);
    banc.partie.deconnecter("j2");
    banc.horloge.avancer(20_000);
    const e = etatPublic(banc);
    expect(e.introduction?.etape).toBe("prets");
    expect(e.introduction?.prets.sort()).toEqual(["j2", "j3", "j4"]);
    banc.partie.introPret("j1");
    expect(etatPublic(banc).introduction?.etape).toBe("visite");
  });

  it("un humain qui se déconnecte pendant « prets » ne retient pas la table", () => {
    const banc = benchIntro();
    banc.horloge.avancer(20_000);
    banc.partie.introPret("j1");
    banc.partie.introPret("j2");
    banc.partie.deconnecter("j3");
    expect(etatPublic(banc).introduction?.etape).toBe("visite");
  });

  it("un joueur qui quitte pendant « prets » est remplacé par un bot déjà prêt", () => {
    const banc = benchIntro();
    banc.horloge.avancer(20_000);
    banc.partie.introPret("j1");
    banc.partie.introPret("j2");
    banc.partie.quitter("j3");
    expect(etatPublic(banc).introduction?.etape).toBe("visite");
  });

  it("que des bots et des absents : « prets » est franchi tout de suite", () => {
    const banc = benchIntro(1, 2);
    banc.partie.deconnecter("j1");
    banc.horloge.avancer(20_000);
    expect(etatPublic(banc).introduction?.etape).toBe("visite");
  });

  it("visite : un seul lot de trois scènes « visite_plateau » de 9 s, puis le dé d’ordre après 27 s", () => {
    const banc = benchIntro();
    banc.horloge.avancer(20_000);
    for (const id of ["j1", "j2", "j3"]) banc.partie.introPret(id);
    const scenes = evenementsDe(banc, "scene").filter((e) => e.nom === "visite_plateau");
    expect(scenes.map((e) => e.donnees)).toEqual([
      { partie: 1, total: 3 },
      { partie: 2, total: 3 },
      { partie: 3, total: 3 },
    ]);
    expect(scenes.every((e) => e.dureeMs === 9000)).toBe(true);
    expect(etatPublic(banc).phaseFinA).toBe(banc.horloge.maintenant() + 27_000);
    banc.horloge.avancer(26_900);
    expect(banc.partie.s.phase).toBe("introduction");
    banc.horloge.avancer(200);
    expect(banc.partie.s.phase).toBe("ordre_passage");
    expect(etatPublic(banc).introduction).toBeNull();
  });

  it("visite : la télé acquitte les trois scènes, le dé d’ordre arrive sans attendre la fin", () => {
    const banc = benchIntro();
    banc.partie.teleArrivee();
    banc.horloge.avancer(20_000);
    for (const id of ["j1", "j2", "j3"]) banc.partie.introPret(id);
    const ids = evenementsDe(banc, "scene").map((e) => e.id);
    banc.horloge.avancer(5000);
    banc.partie.teleFini(ids);
    expect(banc.partie.s.phase).toBe("ordre_passage");
  });

  for (const [nom, avance] of [
    ["regles", 1000],
    ["prets", 25_000],
    ["visite", 51_000],
  ] as const) {
    it(`« Passer » : le Capitaine passe l’introduction pendant « ${nom} » (et seulement lui)`, () => {
      const banc = benchIntro();
      banc.horloge.avancer(avance);
      expect(etatPublic(banc).introduction?.etape).toBe(nom);
      expect(() => banc.partie.introPasser("j2")).toThrow(/Capitaine/);
      expect(banc.partie.s.phase).toBe("introduction");
      banc.partie.introPasser(banc.capitaine);
      expect(banc.partie.s.phase).toBe("ordre_passage");
      // Plus aucune sortie programmée de l’introduction : le dé d’ordre n’est pas dérangé.
      banc.horloge.avancer(10_000);
      expect(banc.partie.s.phase).toBe("ordre_passage");
    });
  }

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
    const j = banc.partie.joueur(r.joueurId as string);
    banc.partie.definirProfil(j.id, { pseudo: "Retard", astre: j.astre, couleur: j.couleur });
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

  it("reprise après redémarrage : l’introduction reprend à l’étape « regles »", () => {
    const banc = benchIntro();
    banc.horloge.avancer(25_000);
    expect(etatPublic(banc).introduction?.etape).toBe("prets");
    const etat = JSON.parse(JSON.stringify(banc.partie.instantaneArret())) as EtatMoteur;
    const h = new HorlogeSimulee();
    const reprise = Partie.restaurer({ code: "ABCD", horloge: h }, etat);
    expect(reprise.s.phase).toBe("introduction");
    expect(reprise.s.intro?.etape).toBe("regles");
    expect(reprise.s.phaseFinA).toBe(h.maintenant() + 20_000);
    h.avancer(20_000);
    // Après une reprise, tous les humains sont déconnectés : ils comptent prêts, la visite suit les règles.
    expect(reprise.s.intro?.etape).toBe("visite");
  });

  it("migration : un instantané ancien sans les champs de l’introduction se charge", () => {
    const banc = creerBanc({ humains: 2 });
    const etat = JSON.parse(JSON.stringify(banc.partie.instantaneArret())) as Record<string, unknown>;
    delete etat["introductionActive"];
    delete etat["intro"];
    delete etat["notionsVues"];
    delete etat["notionEnCours"];
    const reprise = Partie.restaurer({ code: "ABCD", horloge: new HorlogeSimulee() }, etat as unknown as EtatMoteur);
    expect(reprise.s.introductionActive).toBe(true);
    expect(reprise.s.notionsVues).toEqual([]);
    expect(reprise.s.intro).toBeNull();
  });

  it("des bots seuls jouent l’introduction (aucun appui requis) jusqu’au dé d’ordre", () => {
    const banc = creerBanc({ humains: 1, bots: 2, introduction: true });
    banc.partie.definirIntroduction(banc.capitaine, true);
    banc.partie.lancer(banc.capitaine);
    banc.horloge.avancer(20_000);
    banc.partie.introPret(banc.capitaine);
    banc.horloge.avancer(27_100);
    expect(banc.partie.s.phase).toBe("ordre_passage");
  });
});

describe("budget de durée", () => {
  it("l’introduction (20 + 30 + 27 s) et le dé d’ordre tiennent dans les 2 min de règles des 420 s hors tours", () => {
    const intro = RYTHME.intro_regles + RYTHME.intro_prets_max + 3 * RYTHME.visite_partie;
    expect(intro).toBe(77);
    const ordrePire = RYTHME.choix_max + dureeRevelationOrdreMs(8, false) / 1000;
    expect(intro + ordrePire).toBeLessThanOrEqual(120);
    expect(REGLAGES.duree.ouverture_et_fin_s).toBe(420);
  });

  it("le nombre de tours ne dépend pas de l’introduction", () => {
    for (const n of [3, 5, 8]) {
      for (const minutes of DUREES_MINUTES) {
        expect(toursPour(minutes, n)).toBe(Math.max(4, Math.floor((minutes * 60 - 420) / dureeTourSecondes(n) + 0.5)));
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
  it("durée de lecture : 2 s + 0,35 s par mot, arrondie à 100 ms, plafonnée à 11 s", () => {
    expect(dureeLectureMs("un deux trois quatre")).toBe(3400);
    expect(dureeLectureMs("un")).toBe(2400); // 2350 arrondi à 2400
    expect(dureeLectureMs(Array.from({ length: 40 }, () => "mot").join(" "))).toBe(11_000);
    for (const n of Object.values(NOTIONS)) {
      expect(dureeLectureMs(n.texte)).toBeLessThanOrEqual(11_000);
      expect(n.rappel.split(" ").length).toBeLessThan(n.texte.split(" ").length);
    }
  });

  it("les notions minimales du contrat existent", () => {
    for (const id of ["blink", "station", "navette", "chaos", "objets", "rattrapage", "blinks_filants"]) expect(NOTIONS[id]).toBeDefined();
  });

  it("première fois : texte complet ; ensuite : demi-phrase de rappel ; état public puis remise à null", () => {
    const banc = banc3({ notions: true });
    const p = banc.partie;
    p.s.notionsVues = [];
    p.transaction(() => {
      expect(presenterNotion(p, "chaos")).toBe(dureeLectureMs(NOTIONS["chaos"]!.texte));
      attendreTele(p, [], 0, () => undefined); // clôt le lot
    });
    expect(etatPublic(banc).notion).toEqual({ notion: "chaos", texte: NOTIONS["chaos"]!.texte, premiere: true });
    expect(evenementsDe(banc, "notion").at(-1)).toMatchObject({ notion: "chaos", premiere: true, dureeMs: dureeLectureMs(NOTIONS["chaos"]!.texte) });
    p.transaction(() => presenterNotion(p, "chaos"));
    expect(evenementsDe(banc, "notion").at(-1)).toMatchObject({ texte: NOTIONS["chaos"]!.rappel, premiere: false });
    expect(notionVue(p, "chaos")).toBe(true);
  });

  it("« rappel » impose la demi-phrase même pour une notion jamais vue (rappels des Blinks filants)", () => {
    const banc = banc3({ notions: true });
    const p = banc.partie;
    p.transaction(() => presenterNotion(p, "blinks_filants", { rappel: true }));
    expect(evenementsDe(banc, "notion").at(-1)).toMatchObject({ notion: "blinks_filants", premiere: false, texte: NOTIONS["blinks_filants"]!.rappel });
  });

  it("une seule notion par lot d’événements : la seconde attend sa prochaine occurrence", () => {
    const banc = banc3({ notions: true });
    const p = banc.partie;
    p.s.notionsVues = [];
    const avant = evenementsDe(banc, "notion").length;
    p.transaction(() => {
      expect(presenterNotionSiNouvelle(p, "chaos")).toBeGreaterThan(0);
      expect(presenterNotionSiNouvelle(p, "objets")).toBe(0);
      expect(presenterNotion(p, "navette")).toBe(0);
      attendreTele(p, [], 0, () => undefined); // clôt le lot
    });
    expect(notionVue(p, "objets")).toBe(false);
    expect(evenementsDe(banc, "notion")).toHaveLength(avant + 1);
    p.transaction(() => expect(presenterNotionSiNouvelle(p, "objets")).toBeGreaterThan(0));
    expect(notionVue(p, "objets")).toBe(true);
    expect(evenementsDe(banc, "notion")).toHaveLength(avant + 2);
  });

  it("l’attente de la télé est allongée de la durée de lecture, et la télé acquitte la notion", () => {
    const banc = banc3({ notions: true });
    const p = banc.partie;
    const dure = dureeLectureMs(NOTIONS["station"]!.texte);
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
    avancerJusquaEtape(banc, "station", "j1");
    expect(p.s.station?.ouverte).toBe(false);
    expect(etatPublic(banc).notion).toMatchObject({ notion: "station", premiere: true });
    const dure = dureeLectureMs(NOTIONS["station"]!.texte);
    banc.horloge.avancer(dure - 100);
    expect(p.s.station?.ouverte).toBe(false);
    banc.horloge.avancer(200);
    expect(p.s.station?.ouverte).toBe(true);
    expect(notionVue(p, "station")).toBe(true);
    expect(evenementsDe(banc, "notion").filter((e) => e.notion === "station")).toHaveLength(1);
  });

  it("première Station sans rien à acheter : notion et « Rien à ta portée », le tour continue", () => {
    const banc = banc3();
    const p = banc.partie;
    p.s.notionsVues = Object.keys(NOTIONS).filter((n) => n !== "station");
    p.s.caseBlink = "A1";
    installer(banc, { j1: { position: "A2", pieces: 0 } });
    lancerDeImpose(banc, 6);
    avancerJusquaEtape(banc, "route", "j1");
    p.agir("j1", { type: "choisir_route", direction: "A4" });
    for (let i = 0; i < 1200 && p.s.joueurActifId === "j1"; i++) banc.horloge.avancer(50);
    expect(p.s.joueurActifId).not.toBe("j1");
    expect(p.s.station?.ouverte).toBeFalsy();
    expect(evenementsDe(banc, "notion").some((e) => e.notion === "station")).toBe(true);
    expect(evenementsDe(banc, "message").some((e) => e.texte === "Rien à ta portée pour l’instant.")).toBe(true);
  });

  it("annonce du premier tour : la navette est présentée, une seule notion dans le lot", () => {
    const banc = banc3({ notions: true });
    const notions = evenementsDe(banc, "notion");
    expect(notions[0]).toMatchObject({ notion: "navette", premiere: true });
    expect(etatPublic(banc).notion).toBeNull(); // remise à null à l’étape suivante
  });

  it("le registre est vidé au lancement d’une nouvelle partie", () => {
    const banc = creerBanc({ humains: 3, introduction: true });
    banc.partie.definirIntroduction(banc.capitaine, false);
    banc.partie.s.notionsVues = ["blink"];
    banc.partie.lancer(banc.capitaine);
    expect(banc.partie.s.notionsVues).toEqual([]);
  });

  it("clés de rythme du contrat", () => {
    expect(dureeMs("intro_regles")).toBe(20_000);
    expect(dureeMs("intro_prets_max")).toBe(30_000);
    expect(dureeMs("visite_partie")).toBe(9000);
    expect(dureeMs("ordre_par_joueur")).toBe(700);
    expect(dureeMs("ordre_liste")).toBe(3000);
  });
});
