// Deux plateaux courts, choisis au lobby (docs/superpowers/specs/2026-12-29-deux-plateaux-design.md) : le choix du Capitaine,
// sa sauvegarde, la reprise d’une partie d’avant sur ses 78 cases, et la règle qui compte le plus : une mécanique absente d’un
// plateau ne se voit nulle part.
import { readFileSync } from "node:fs";
import {
  LIBELLE_QUARTIER,
  MECANIQUES,
  NOUVEAUTES,
  PLATEAUX_PROPOSES,
  PLATEAU_POTAGER_SATURNE,
  aMecanique,
  objetsEnVente,
  plateauParId,
  tourNouveaute,
  typeVisible,
  type ChoixPlateau,
  type EtatPrive,
  type EtatPublic,
  type Evenement,
  type IdMecanique,
  type IdObjet,
  type Plateau,
} from "@blink/shared";
import { describe, expect, it } from "vitest";
import { Controle } from "../../../outils/simulateur/src/controle.js";
import { jouerPartieRapide, type OptionsPartieRapide } from "../../../outils/simulateur/src/partie-rapide.js";
import { voixDeLEvenement } from "../../web/src/lib/voix-regles.js";
import { adversaireDuel } from "../src/moteur/duel-moteur.js";
import { typeCase } from "../src/moteur/evolution-moteur.js";
import { HorlogeSimulee } from "../src/moteur/horloge.js";
import { Partie, type EcouteurPartie } from "../src/moteur/partie.js";
import { graphePourPlateauId } from "../src/moteur/plateau.js";
import { montantPeage } from "../src/moteur/pousses-moteur.js";
import { REGLAGES } from "../src/moteur/reglages.js";
import { listeNavettesOuvertes, sortiesPour } from "../src/moteur/route-moteur.js";
import { preparerCorrection, preparerPlateau } from "../src/moteur/secours.js";
import type { EtatMoteur } from "../src/moteur/types.js";
import { decrireEvenement } from "../src/secours/journal.js";
import { banc3, creerBanc, installer, passerLesEndormis, type Banc } from "./aides.js";

type IdPropose = (typeof PLATEAUX_PROPOSES)[number];

const graphe = (id: string) => {
  const g = graphePourPlateauId(id);
  if (!g) throw new Error(`plateau inconnu : ${id}`);
  return g;
};
const copie = (e: EtatMoteur): EtatMoteur => JSON.parse(JSON.stringify(e)) as EtatMoteur;
const restaurer = (e: EtatMoteur): Partie => Partie.restaurer({ code: "ABCD", horloge: new HorlogeSimulee() }, copie(e));

/** Trois humains au lobby du Potager, comme la salle les crée. */
const lobby = (graine = 1): Banc => creerBanc({ humains: 3, graine, partie: { plateau: graphe("potager"), reglages: REGLAGES, botsActifs: false } });

/** Partie lancée sur ce plateau, au choix de j1, avec le plateau qui évolue. */
const enJeu = (id: string): Banc => banc3({ partie: { plateau: graphe(id), reglages: REGLAGES } });

function refus(fn: () => void): string {
  try {
    fn();
  } catch (e) {
    return (e as { code?: string }).code ?? String(e);
  }
  return "accepté";
}

describe("choix du plateau au lobby", () => {
  it("le Capitaine choisit le plateau au lobby, et lui seul", () => {
    const { partie, capitaine } = lobby();
    expect(partie.etatPublic()).toMatchObject({ plateau: { id: "potager" }, reglages: { plateau: "potager" } });

    expect(refus(() => partie.definirPlateau("j2", "port-brume"))).toBe(refus(() => partie.definirDuree("j2", 60)));
    expect(refus(() => partie.definirPlateau("j2", "port-brume"))).not.toBe("accepté");
    for (const inconnu of ["anneau-navettes", "lune", "", null, undefined, 3, {}]) {
      expect(refus(() => partie.definirPlateau(capitaine, inconnu)), String(inconnu)).toBe("plateau_invalide");
    }
    expect(partie.graphe.plateau.id).toBe("potager");

    partie.definirPlateau(capitaine, "port-brume");
    expect(partie.graphe.plateau.id).toBe("port-brume");
    const e = partie.etatPublic();
    expect(e).toMatchObject({ plateau: { id: "port-brume" }, reglages: { plateau: "port-brume" } });
    expect(partie.graphe.emplacementsBlink).toContain(e.plateau.caseBlink);

    partie.lancer(capitaine);
    expect(refus(() => partie.definirPlateau(capitaine, "potager"))).toBe(refus(() => partie.definirDuree(capitaine, 60)));
    expect(partie.graphe.plateau.id).toBe("port-brume");
  });

  it("la partie se joue sur le plateau choisi : départ, premier Blink, Blinks filants", () => {
    for (const id of PLATEAUX_PROPOSES) {
      const { partie, capitaine } = lobby();
      partie.definirPlateau(capitaine, id === "potager" ? "port-brume" : "potager");
      partie.definirPlateau(capitaine, id);
      partie.lancer(capitaine);
      const plateau = plateauParId(id)!;
      expect(partie.s.joueurs.map((j) => j.position), id).toEqual(["D0", "D0", "D0"]);
      expect(partie.s.caseBlink, id).toBe(plateau.premierBlink);
      expect(plateau.emplacementsBlink, id).toContain(plateau.premierBlink);
      expect(partie.s.categoriesBlinksFilants.includes("voyageur"), id).toBe(id !== "potager");
    }
  });

  it("au hasard : le plateau tiré survit à une sauvegarde et à une restauration", () => {
    const tires = new Set<string>();
    for (let graine = 1; graine <= 16; graine++) {
      const { partie, capitaine } = lobby(graine);
      const instantanes: EtatMoteur[] = [];
      partie.ecouteur = { instantane: (e) => instantanes.push(copie(e)) };
      partie.definirPlateau(capitaine, "hasard");
      const { id } = partie.graphe.plateau;
      tires.add(id);
      expect(PLATEAUX_PROPOSES).toContain(id);
      expect(partie.etatPublic()).toMatchObject({ plateau: { id }, reglages: { plateau: "hasard" } });
      // La télé rechargée relit l’état, le serveur relancé relit la sauvegarde du lobby : le plateau tiré ne change plus.
      expect(partie.etatPublic().plateau.id).toBe(id);
      const reprise = restaurer(instantanes.at(-1)!);
      expect(reprise.etatPublic()).toMatchObject({ plateau: { id }, reglages: { plateau: "hasard" } });
      partie.lancer(capitaine);
      const enCours = restaurer(partie.instantaneArret());
      expect(enCours.etatPublic()).toMatchObject({ plateau: { id }, reglages: { plateau: "hasard" } });
      partie.arreter();
      reprise.arreter();
      enCours.arreter();
    }
    expect([...tires].sort()).toEqual([...PLATEAUX_PROPOSES].sort());
  });

  /** Joue une partie jusqu’au podium, puis « Rejouer » : le plateau du nouveau lobby. */
  function rejouee(partie: Partie, capitaine: string): string {
    partie.lancer(capitaine);
    Object.assign(partie.s, { phase: "podium", etape: null, joueurActifId: null });
    partie.rejouer(capitaine);
    expect(partie.s.phase).toBe("lobby");
    return partie.graphe.plateau.id;
  }

  it("rejouer garde le plateau choisi, et tire de nouveau « au hasard »", () => {
    const { partie, capitaine } = lobby(4);
    for (const id of PLATEAUX_PROPOSES) {
      partie.definirPlateau(capitaine, id);
      for (let i = 0; i < 4; i++) expect(rejouee(partie, capitaine)).toBe(id);
    }
    partie.definirPlateau(capitaine, "hasard");
    const suite = Array.from({ length: 24 }, () => rejouee(partie, capitaine));
    expect([...new Set(suite)].sort()).toEqual([...PLATEAUX_PROPOSES].sort());
    expect(partie.etatPublic().reglages.plateau).toBe("hasard");
  });
});

describe("une partie d’avant", () => {
  /** L’instantané qu’aurait écrit le serveur d’hier : 78 cases, aucun des nouveaux champs. */
  function instantaneDAvant(): EtatMoteur {
    const banc = banc3({ partie: { plateau: graphe("potager-saturne"), reglages: REGLAGES } });
    const etat = copie(banc.partie.instantaneArret());
    etat.tour = 5;
    etat.toursTotal = 10;
    etat.pousses = [{ caseId: "P05", joueurId: "j2" }];
    delete etat.choixPlateau;
    expect(Object.keys(etat).filter((c) => /plateau/i.test(c))).toEqual(["plateauId"]);
    return etat;
  }

  it("une partie d’avant reprend sur ses 78 cases", () => {
    const partie = restaurer(instantaneDAvant());
    const e = partie.etatPublic();
    expect(e.plateau.id).toBe("potager-saturne");
    expect(partie.graphe.destinations()).toHaveLength(78);
    expect(e.reglages.plateau).toBeUndefined();
    expect(montantPeage(partie, partie.s.pousses[0]!)).toBe(5);
    expect(e.plateau).toMatchObject({ peage: 5, pousses: [{ caseId: "P05", joueurId: "j2", stade: 2, peage: 5 }], tournesol: { cote: "est", prix: 5 } });
    expect(e.plateau.citerne).toBeTypeOf("number");
    expect(e.plateau.navettesOuvertes).toEqual([2, 3]);
    expect(e.plateau.nouveautes).toEqual(["rouges", "paris", "navettes", "boutique"]);
  });

  it("ses paliers, ses cases fermées et ses objets sont ceux d’hier", () => {
    const p = PLATEAU_POTAGER_SATURNE;
    const siennes = NOUVEAUTES.filter((id) => p.ouverture[id] !== undefined);
    expect(siennes).toEqual(["rouges", "paris", "navettes", "boutique", "chaos", "attractions", "final"]);
    expect(siennes.map((id) => tourNouveaute(id, 8, p))).toEqual([2, 3, 3, 4, 5, 6, 7]);
    expect(MECANIQUES.every((m) => aMecanique(p, m))).toBe(true);
    for (const type of ["serre", "lunette", "cueillette", "vol_blink"] as const) expect(typeVisible(type, [], p)).toBe("petite");
    expect(objetsEnVente(undefined, p)).toContain("cle_navette");
  });

  it("finie, elle se rejoue sur le plateau par défaut", () => {
    const partie = restaurer(instantaneDAvant());
    // Après un redémarrage du serveur, personne n’est connecté : le premier téléphone revenu est Capitaine.
    partie.rejoindre("appareil-1");
    Object.assign(partie.s, { phase: "podium", etape: null, joueurActifId: null });
    partie.rejouer(partie.s.capitaineId as string);
    expect(partie.etatPublic()).toMatchObject({ phase: "lobby", plateau: { id: "potager" }, reglages: { plateau: "potager" } });
  });
});

describe("chaque plateau annonce et ouvre ses propres nouveautés", () => {
  it("premier tour : Serres ouvertes au Potager, navettes ouvertes à Port-Brume", () => {
    const { partie: potager } = enJeu("potager");
    expect(potager.s.tour).toBe(1);
    expect(potager.etatPublic().plateau.nouveautes).toEqual([]);
    for (const c of ["P02", "P12"]) expect(typeCase(potager, c), c).toBe("serre");
    expect([...new Set(potager.graphe.ids.map((c) => typeCase(potager, c)))].sort()).toEqual(["bleue", "citerne", "depart", "petite", "serre"]);
    expect(listeNavettesOuvertes(potager)).toEqual([]);

    const { partie: port } = enJeu("port-brume");
    expect(port.s.tour).toBe(1);
    expect(port.etatPublic().plateau.nouveautes).toEqual([]);
    expect(port.etatPublic().plateau.navettesOuvertes).toEqual([1, 2]);
    expect([...new Set(port.graphe.ids.map((c) => typeCase(port, c)))].sort()).toEqual(["bleue", "depart", "petite"]);
    const j = installer2(port, "P03");
    expect(sortiesPour(port, j).map((s) => s.suivante).sort()).toEqual(["P04", "P10"]);
  });

  /** Pose un pion sur une case, sans jouer. */
  function installer2(p: Partie, position: string) {
    const j = p.joueur("j1");
    j.position = position;
    return j;
  }

  it("une nouveauté absente du plateau n’arrive jamais", () => {
    for (const id of ["potager", "port-brume"]) {
      const plateau = plateauParId(id)!;
      expect(tourNouveaute("attractions", 12, plateau), id).toBe(Infinity);
      expect(tourNouveaute("navettes", 12, plateau), id).toBe(Infinity);
      const paliers = NOUVEAUTES.map((n) => tourNouveaute(n, 12, plateau)).filter(Number.isFinite);
      expect(Math.min(...paliers), id).toBeGreaterThan(1);
      expect(Math.max(...paliers), id).toBeLessThanOrEqual(12);
    }
    expect(tourNouveaute("jardin", 12, plateauParId("port-brume")!)).toBe(Infinity);
  });

  it("les duels arrivent avec la Pie, le Tournesol payant avec le jardin", () => {
    const banc = enJeu("potager");
    const p = banc.partie;
    p.s.toursTotal = 10;
    const plateau = p.graphe.plateau;
    installer(banc, { j1: { position: "P06", pieces: 20 }, j2: { position: "P06", pieces: 20 } });
    const j = p.joueur("j1");
    j.tour.adeplace = true;
    const pie = tourNouveaute("pie", 10, plateau);
    const jardin = tourNouveaute("jardin", 10, plateau);
    expect(jardin).toBeLessThan(pie);
    p.s.tour = pie - 1;
    expect(adversaireDuel(p, j)).toBeNull();
    p.s.tour = pie;
    expect(adversaireDuel(p, j)?.id).toBe("j2");
    j.position = "C0";
    p.s.tour = jardin - 1;
    expect(sortiesPour(p, j).filter((s) => s.prix !== undefined)).toEqual([]);
    p.s.tour = jardin;
    expect(sortiesPour(p, j).filter((s) => s.prix !== undefined)).toHaveLength(1);
  });
});

const lire = (chemin: string): string => readFileSync(new URL(`../../../${chemin}`, import.meta.url), "utf8");
const REPLIQUES = JSON.parse(lire("outils/voix/repliques.json")) as Record<string, string>;

/** Les mots qui trahissent une mécanique, dans une phrase comme dans un identifiant. */
const MOTS: Record<IdMecanique, RegExp> = {
  pousses: /\bpousses?\b|graine|\bserres?\b|péage|citrouille|jardin|floraison|arrosage/i,
  tournesol: /tournesol/i,
  citerne: /citerne/i,
  cueillette: /cueillette|véreuse/i,
  lunette: /lunette/i,
  navettes: /navette|grand_depart/i,
};

/** Ce qui, dans ces textes, nomme une mécanique ou un quartier que ce plateau n’a pas. */
function deplaces(plateau: Plateau, textes: Iterable<string>): string[] {
  const ici = new Set(plateau.cases.map((c) => c.quartier));
  const ailleurs = Object.entries(LIBELLE_QUARTIER).flatMap(([q, nom]) => (ici.has(q as never) ? [] : [nom.replace(/^(le |la |l’)/, "")]));
  const interdits = [
    ...MECANIQUES.filter((m) => !aMecanique(plateau, m)).map((m) => MOTS[m]),
    ...ailleurs.map((nom) => new RegExp(`(?<![\\p{L}-])${nom}(?![\\p{L}-])`, "u")),
  ];
  return [...textes].filter((t) => interdits.some((mot) => mot.test(t)));
}

describe("une mécanique absente ne se voit nulle part", () => {
  interface Releve {
    etats: EtatPublic[];
    objets: Set<IdObjet>;
    evenements: Evenement[];
    /** Tous les textes et identifiants envoyés aux écrans, télé et téléphones. */
    textes: Set<string>;
    /** Films lancés à la télé. */
    films: Set<string>;
  }
  const noter = (textes: Set<string>, x: unknown): void => {
    if (typeof x === "string") textes.add(x);
    else if (typeof x === "object" && x !== null) for (const v of Object.values(x)) noter(textes, v);
  };
  /** Tout ce que la voix et les films ont dit pendant la partie. */
  const paroles = (r: Releve): string[] => {
    const duFilm = (id: string): string[] => [
      ...Object.keys(REPLIQUES).filter((cle) => cle.startsWith(`film.${id}.`)),
      ...[...lire(`outils/films/scenes/${id}.tsx`).matchAll(/"((?:objet|notion|nouveaute|commun)\.[a-z_.]+)"/g)].map((m) => m[1]!),
    ];
    const cles = [...r.evenements.flatMap(voixDeLEvenement), ...[...r.films].flatMap(duFilm)];
    expect(cles.filter((cle) => !(cle in REPLIQUES))).toEqual([]);
    return cles.map((cle) => REPLIQUES[cle]!);
  };

  /** Une partie entière de bots, telle que les écrans la reçoivent : états (un par changement de plateau), objets vus, événements. */
  function jouer(id: IdPropose, joueurs: number, graine: number): { partie: Partie; releve: Releve } {
    const horloge = new HorlogeSimulee();
    const releve: Releve = { etats: [], objets: new Set(), evenements: [], textes: new Set(), films: new Set() };
    let dernier = "";
    let partie: Partie | null = null;
    const ecouteur: EcouteurPartie = {
      etat: (e) => {
        for (const o of e.station?.offres ?? []) releve.objets.add(o.objet);
        // Les mains de tout le monde, bots compris : eux ne reçoivent pas d’état privé.
        for (const j of partie?.s.joueurs ?? []) for (const o of j.inventaire) releve.objets.add(o);
        if (e.presentation) releve.films.add(e.presentation.id);
        const cle = JSON.stringify([e.plateau, e.categoriesBlinksFilants, e.attraction, e.evenement, e.presentation]);
        if (cle !== dernier) {
          releve.etats.push(e);
          noter(releve.textes, e);
        }
        dernier = cle;
      },
      prive: (_, e: EtatPrive) => {
        noter(releve.textes, e.actionAttendue);
        for (const o of e.inventaire) releve.objets.add(o);
        const a = e.actionAttendue;
        if (a?.type === "objet_gratuit") for (const o of a.propositions) releve.objets.add(o);
        if (a?.type === "station") for (const o of a.offres) releve.objets.add(o.objet);
      },
      evenements: (l) => {
        releve.evenements.push(...l);
        noter(releve.textes, l);
      },
    };
    partie = new Partie({ code: "ABCD", horloge, graine, plateau: graphe(id), ecouteur });
    const capitaine = partie.rejoindre("appareil-1").joueurId as string;
    const moi = partie.joueur(capitaine);
    partie.definirProfil(capitaine, { pseudo: "Léa", astre: moi.astre, couleur: moi.couleur });
    for (let i = 1; i < joueurs; i++) partie.ajouterBot(capitaine);
    partie.definirDuree(capitaine, 60);
    partie.lancer(capitaine);
    for (let pas = 0; partie.s.phase !== "podium"; pas++) {
      if (pas > 40_000) throw new Error(`Partie sans fin sur ${id} (graine ${graine}, ${partie.s.phase}, ${partie.s.etape}, tour ${partie.s.tour})`);
      horloge.avancer(1000);
      passerLesEndormis(partie);
      for (const o of partie.s.offreTour) releve.objets.add(o.objet);
    }
    partie.arreter();
    return { partie, releve };
  }

  const PARTIES = 30;
  const types = (r: Releve): Set<string> => new Set(r.evenements.map((e) => e.type));
  const notions = (r: Releve): string[] => r.evenements.flatMap((e) => (e.type === "notion" ? [e.notion] : []));
  const attractions = (r: Releve): string[] => r.evenements.flatMap((e) => (e.type === "attraction" ? [e.attraction] : []));
  const duPlateau = (r: Releve): unknown[] => r.evenements.flatMap((e) => (e.type === "scene" && e.nom === "evenement" ? [e.donnees?.["id"]] : []));

  it("au Potager : ni navette, ni Clé de navette, ni Grand départ", { timeout: 300_000 }, () => {
    const vus = { attractions: new Set<string>(), objets: new Set<IdObjet>(), types: new Set<string>(), films: new Set<string>() };
    for (let graine = 1; graine <= PARTIES; graine++) {
      const { releve: r } = jouer("potager", 3 + (graine % 3), graine);
      for (const e of r.etats) {
        expect(e.plateau.navettesOuvertes).toEqual([]);
        expect(e.categoriesBlinksFilants.map((c) => c.id)).not.toContain("voyageur");
      }
      expect(r.objets).not.toContain("cle_navette");
      expect(duPlateau(r)).not.toContain("grand_depart");
      expect(notions(r)).not.toContain("navette");
      expect(notions(r)).not.toContain("lunette");
      expect(r.evenements.flatMap((e) => (e.type === "nouveaute" ? [e.nouveaute] : []))).not.toContain("navettes");
      expect(JSON.stringify(r.evenements)).not.toMatch(/navette/i);
      expect(deplaces(plateauParId("potager")!, [...r.textes, ...paroles(r)])).toEqual([]);
      for (const f of r.films) vus.films.add(f);
      for (const a of attractions(r)) vus.attractions.add(a);
      for (const o of r.objets) vus.objets.add(o);
      for (const t of types(r)) vus.types.add(t);
    }
    // Ce que le Potager a, lui, se voit bien.
    expect([...vus.attractions].sort()).toEqual(["cueillette", "pie", "serre"]);
    expect(vus.objets).toContain("graine");
    expect([...vus.films]).toEqual(expect.arrayContaining(["intro", "objets", "compte-juste"]));
    expect([...vus.types]).toEqual(expect.arrayContaining(["tournesol", "citerne", "pousse", "peage", "duel", "crepuscule"]));
  });

  it("à Port-Brume : ni Citerne, ni Pousse, ni Tournesol, ni Cueillette", { timeout: 300_000 }, () => {
    const vus = { attractions: new Set<string>(), objets: new Set<IdObjet>(), films: new Set<string>(), navettes: 0 };
    for (let graine = 1; graine <= PARTIES; graine++) {
      const { releve: r } = jouer("port-brume", 3 + (graine % 3), graine);
      for (const e of r.etats) for (const cle of ["tournesol", "citerne", "pousses", "peage"]) expect(e.plateau).not.toHaveProperty(cle);
      expect(r.objets).not.toContain("graine");
      for (const t of ["tournesol", "citerne", "citerne_videe", "pousse", "peage", "cueillette"]) expect(types(r)).not.toContain(t);
      for (const n of ["citerne", "tournesol", "serre", "pousse", "lunette", "cueillette"]) expect(notions(r)).not.toContain(n);
      expect(deplaces(plateauParId("port-brume")!, [...r.textes, ...paroles(r)])).toEqual([]);
      for (const f of r.films) vus.films.add(f);
      for (const a of attractions(r)) vus.attractions.add(a);
      for (const o of r.objets) vus.objets.add(o);
      vus.navettes += r.evenements.filter((e) => e.type === "pas" && graphe("port-brume").estVol(e.de, e.vers)).length;
    }
    expect([...vus.attractions]).toEqual(["pie"]);
    expect(vus.objets).toContain("cle_navette");
    expect([...vus.films]).toEqual(expect.arrayContaining(["intro", "objets", "compte-juste"]));
    expect(vus.navettes).toBeGreaterThan(0);
  });

  it("le journal de secours nomme les routes du Tournesol comme les flèches de ce plateau", () => {
    const phrase = (id: string, vers: "est" | "ouest") => decrireEvenement(enJeu(id).partie, { id: "1", tour: 1, type: "tournesol", vers, joueurId: null });
    expect([phrase("potager", "est"), phrase("potager", "ouest")]).toEqual(["Le Grand Tournesol regarde la Serre.", "Le Grand Tournesol regarde la Cueillette."]);
    expect([phrase("potager-saturne", "est"), phrase("potager-saturne", "ouest")]).toEqual(["Le Grand Tournesol regarde l’Observatoire.", "Le Grand Tournesol regarde le Verger."]);
  });

  it("l’outil de secours refuse ce que le plateau n’a pas", () => {
    const { partie: port } = enJeu("port-brume");
    expect(() => preparerPlateau(port, { citerne: 12 })).toThrow(/Citerne/);
    expect(() => preparerPlateau(port, { pousse: { case: "P01", joueurId: "j1" } })).toThrow(/Pousse/);
    expect(() => preparerCorrection(port, { joueurId: "j1", objetsAjoutes: ["Graine"] })).toThrow(/Graine/);
    const { partie: potager } = enJeu("potager");
    expect(() => preparerCorrection(potager, { joueurId: "j1", objetsAjoutes: ["Clé de navette"] })).toThrow(/Clé de navette/);
    expect(preparerPlateau(potager, { citerne: 12 }).annonce).toContain("Citerne");
  });

  it.each((["potager", "port-brume"] as const).flatMap((id) => [3, 4, 8].map((joueurs) => ({ id, joueurs }))))(
    "une partie de bots se termine sur chaque plateau : $id, $joueurs joueurs",
    { timeout: 120_000 },
    ({ id, joueurs }) => {
      const { partie } = jouer(id, joueurs, 100 + joueurs);
      expect(partie.graphe.plateau.id).toBe(id);
      expect(partie.s.fin?.classement).toHaveLength(joueurs);
      expect(partie.s.fin?.blinksFilants).toHaveLength(3);
      expect(partie.s.joueurs.every((j) => j.position !== null && partie.graphe.existe(j.position))).toBe(true);
    },
  );
});

describe("l’arbitre du simulateur ne trouve rien à redire", () => {
  // Il ne lit que ce que reçoivent les écrans, et connaît les paliers et les mécaniques de chaque plateau (outils/simulateur).
  const parties: OptionsPartieRapide[] = PLATEAUX_PROPOSES.flatMap((plateau, i) => [
    { plateau, joueurs: 3, dureeMinutes: 60, graine: 910 + i },
    { plateau, joueurs: 4, dureeMinutes: 90, graine: 920 + i },
    { plateau, joueurs: 6, dureeMinutes: 60, graine: 930 + i, tele: "rapide", coupures: 6, endormis: 4 },
    { plateau, joueurs: 8, dureeMinutes: 120, graine: 940 + i, bots: 3 },
  ]);

  it.each(parties)("$plateau, $joueurs joueurs, $dureeMinutes minutes", { timeout: 120_000 }, (o) => {
    const r = jouerPartieRapide(o);
    expect(r.terminee).toBe(true);
    expect(r.anomalies.map((a) => `${a.type} : ${a.detail} (tour ${a.etat?.tour}, ${a.etat?.etape ?? a.etat?.phase})`)).toEqual([]);
  });

  it("il voit une mécanique qui n’a rien à faire là", () => {
    const { partie } = enJeu("port-brume");
    const controle = new Controle();
    const etat = structuredClone(partie.etatPublic());
    etat.plateau.citerne = 12;
    controle.recevoirEtat(etat, 0);
    expect(controle.anomalies.map((a) => a.type)).toContain("mecanique_absente");
  });
});

// Le type du choix reste fermé : ce que propose le lobby, et rien d’autre.
const _choix: ChoixPlateau[] = ["potager", "port-brume", "hasard"];
void _choix;
