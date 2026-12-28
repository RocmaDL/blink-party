// Outil de secours, côté moteur : pause, corrections, déblocage, retour à une sauvegarde, joueur confié à un bot.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { HorlogePartie } from "../src/moteur/horloge-partie.js";
import { HorlogeSimulee } from "../src/moteur/horloge.js";
import { Partie } from "../src/moteur/partie.js";
import {
  diagnostiquer,
  listerSauvegardes,
  mettreEnPause,
  preparerAnnulation,
  preparerBlink,
  preparerConfier,
  preparerCorrection,
  preparerMessage,
  preparerPassage,
  preparerPlateau,
  preparerRendre,
  preparerRetour,
  reprendre,
} from "../src/moteur/secours.js";
import type { EtatMoteur } from "../src/moteur/types.js";
import { avancerJusqua, avancerJusquaEtape, avancerJusquaPhase, avancerJusquaTour, banc3, bancPotager, creerBanc, enregistreur, installer, lancerDeImpose, type Banc } from "./aides.js";

const copie = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const publicDe = (b: Banc) => b.partie.etatPublic();

/** Dernière sauvegarde dont le nom contient `mot`. */
const sauvegarde = (b: Banc, mot: string) => {
  const s = listerSauvegardes(b.partie).filter((x) => x.texte.includes(mot)).at(-1);
  if (!s) throw new Error(`Aucune sauvegarde « ${mot} »`);
  return s;
};

function corriger(b: Banc, d: Parameters<typeof preparerCorrection>[1]) {
  return preparerCorrection(b.partie, d).appliquer();
}

/** Redémarrage du serveur : la partie repart du dernier point enregistré. */
function redemarrer(b: Banc, attendreRetourHumain = true): Banc {
  const { ecouteur, rec } = enregistreur();
  const horloge = new HorlogeSimulee(b.horloge.maintenant() + 60_000);
  const partie = Partie.restaurer({ code: "ABCD", horloge, ecouteur, botsActifs: false }, copie(b.partie.instantaneArret()) as EtatMoteur, { attendreRetourHumain });
  return { partie, horloge, rec, capitaine: b.capitaine };
}

describe("horloge d’une partie", () => {
  it("fige l’heure et rend à chaque minuteur le temps qu’il lui restait", () => {
    const base = new HorlogeSimulee();
    const h = new HorlogePartie(base);
    const partis: string[] = [];
    h.apres(1000, () => partis.push("a"));
    h.apres(5000, () => partis.push("b"));
    base.avancer(600);
    const avant = h.maintenant();
    h.suspendre();
    base.avancer(3_600_000);
    expect(h.maintenant()).toBe(avant);
    h.apres(100, () => partis.push("posé en pause"));
    base.avancer(1000);
    expect(partis).toEqual([]);
    h.relancer();
    expect(h.maintenant()).toBe(avant);
    base.avancer(100);
    expect(partis).toEqual(["posé en pause"]);
    base.avancer(299);
    expect(partis).toHaveLength(1);
    base.avancer(1);
    expect(partis).toEqual(["posé en pause", "a"]);
    base.avancer(4000);
    expect(partis).toEqual(["posé en pause", "a", "b"]);
    expect(h.reelle() - h.maintenant()).toBe(3_601_000);
  });

  it("un minuteur annulé pendant la pause ne repart pas, un minuteur déclenché ne part qu’une fois", () => {
    const base = new HorlogeSimulee();
    const h = new HorlogePartie(base);
    let n = 0;
    const annule = h.apres(100, () => (n += 100));
    const force = h.apres(100, () => (n += 1));
    h.suspendre();
    annule.annuler();
    h.relancer();
    expect(h.declencher(force)).toBe(true);
    expect(h.declencher(force)).toBe(false);
    base.avancer(1000);
    expect(n).toBe(1);
  });
});

describe("pause", () => {
  it("arrête la partie, refuse le dé du joueur, puis lui rend tout son temps", () => {
    const b = banc3();
    b.horloge.avancer(3000);
    const depuisMs = (): number => publicDe(b).maintenantServeur - publicDe(b).attente!.depuis;
    mettreEnPause(b.partie, "On vérifie un truc.");
    expect(publicDe(b).pause).toEqual({ message: "On vérifie un truc." });
    b.horloge.avancer(3_600_000);
    expect(b.partie.s.etape).toBe("choix");
    expect(depuisMs()).toBe(3000); // la pause ne compte pas dans l’attente
    expect(() => b.partie.agir("j1", { type: "lancer_de" })).toThrow(/en pause/);
    reprendre(b.partie);
    expect(publicDe(b).pause).toBeNull();
    b.horloge.avancer(60_000);
    expect(b.partie.s.etape).toBe("choix");
    b.partie.agir("j1", { type: "lancer_de" });
    expect(b.partie.s.etape).toBe("de");
  });

  it("repousse l’heure de fin annoncée de la durée de la pause", () => {
    const b = banc3();
    const avant = publicDe(b).heureFinEstimee as number;
    mettreEnPause(b.partie, null);
    b.horloge.avancer(600_000);
    reprendre(b.partie);
    expect(publicDe(b).heureFinEstimee).toBe(avant + 600_000);
  });

  it("retient le « fini » de la télé pendant la pause et passe à la suite à la reprise", () => {
    const b = banc3();
    b.partie.teleArrivee();
    b.partie.agir("j1", { type: "lancer_de" });
    const ids = [...(b.partie.attenteTele?.ids ?? [])];
    expect(ids.length).toBeGreaterThan(0);
    mettreEnPause(b.partie, null);
    b.partie.teleFini(ids);
    b.horloge.avancer(600_000);
    expect(b.partie.s.etape).toBe("de");
    reprendre(b.partie);
    expect(b.partie.s.etape).not.toBe("de");
  });

  it("une télé muette ne bloque pas après la pause : le délai de secours garde son temps restant", () => {
    const b = banc3();
    b.partie.teleArrivee();
    b.partie.agir("j1", { type: "lancer_de" });
    mettreEnPause(b.partie, null);
    b.partie.teleDepart(); // la télé est rechargée pendant la pause
    b.partie.teleArrivee();
    b.horloge.avancer(600_000);
    expect(b.partie.s.etape).toBe("de");
    reprendre(b.partie);
    b.horloge.avancer(20_000);
    expect(b.partie.s.etape).not.toBe("de");
  });

  it("refuse une pause au lobby et une reprise sans pause, change la phrase d’une pause en cours", () => {
    const lobby = creerBanc({ humains: 3 });
    expect(() => mettreEnPause(lobby.partie, null)).toThrow(/n’a pas commencé/);
    const b = banc3();
    expect(() => reprendre(b.partie)).toThrow(/pas en pause/);
    mettreEnPause(b.partie, null);
    mettreEnPause(b.partie, "Encore une minute.");
    expect(publicDe(b).pause?.message).toBe("Encore une minute.");
  });

  it("un téléphone coupé et revenu pendant la pause ne perd pas son tour ; un absent joue seul après la reprise", () => {
    const b = banc3();
    mettreEnPause(b.partie, null);
    b.partie.deconnecter("j1");
    b.partie.rejoindre("appareil-1");
    reprendre(b.partie);
    b.horloge.avancer(5000);
    expect(b.partie.s.etape).toBe("choix");
    mettreEnPause(b.partie, null);
    b.partie.deconnecter("j1");
    b.horloge.avancer(60_000);
    expect(b.partie.s.etape).toBe("choix");
    reprendre(b.partie);
    b.horloge.avancer(1500);
    expect(b.partie.s.etape).toBe("de");
  });

  it("survit à un redémarrage : la partie attend la commande de reprise, même quand un joueur revient", () => {
    const b = banc3();
    mettreEnPause(b.partie, "Je redémarre le serveur.");
    const r = redemarrer(b);
    expect(publicDe(r).pause?.message).toBe("Je redémarre le serveur.");
    for (const n of [1, 2, 3]) r.partie.rejoindre(`appareil-${n}`);
    r.horloge.avancer(3_600_000);
    expect(r.partie.repriseEnAttente).toBe(true);
    expect(r.partie.s.joueurActifId).toBe("j1");
    reprendre(r.partie);
    expect(r.partie.repriseEnAttente).toBe(false);
    avancerJusquaTour(r, "j1");
  });

  it("redémarrage pendant la pause puis reprise sans personne : la partie attend un téléphone", () => {
    const b = banc3();
    mettreEnPause(b.partie, null);
    const r = redemarrer(b);
    reprendre(r.partie);
    expect(diagnostiquer(r.partie).situation).toBe("attend_un_retour");
    r.partie.rejoindre("appareil-2");
    expect(diagnostiquer(r.partie).situation).toBe("en_cours");
  });
});

describe("pause pendant un mini-jeu", () => {
  const avant = process.env["BLINK_MINI_JEU"];
  beforeEach(() => void (process.env["BLINK_MINI_JEU"] = "compte-juste"));
  afterEach(() => {
    if (avant === undefined) delete process.env["BLINK_MINI_JEU"];
    else process.env["BLINK_MINI_JEU"] = avant;
  });

  function jusquAuJeu(b: Banc): void {
    avancerJusqua(b, () => b.partie.s.miniJeu?.sousPhase === "jeu" && b.partie.s.phase === "mini_jeu");
  }

  it("le chrono du jeu s’arrête et repart, un départ pendant la pause est pris en compte à la reprise", () => {
    // La même partie sans pause dit quand le jeu finit : après son dernier pot, donc avant la limite annoncée.
    const temoin = banc3({ humains: 4 });
    jusquAuJeu(temoin);
    temoin.horloge.avancer(2000);
    let reste = 0;
    for (; temoin.partie.s.miniJeu?.sousPhase === "jeu"; reste += 100) temoin.horloge.avancer(100);
    expect(reste).toBeGreaterThan(290_000);

    const b = banc3({ humains: 4 });
    jusquAuJeu(b);
    b.horloge.avancer(2000);
    mettreEnPause(b.partie, null);
    b.partie.deconnecter("j4");
    expect(b.partie.s.miniJeu?.departs).toEqual([]);
    b.horloge.avancer(3_600_000);
    expect(b.partie.s.miniJeu?.sousPhase).toBe("jeu");
    expect(() => b.partie.envoyerMiniJeu("j1", { type: "proposer", nombre: 10 })).toThrow(/en pause/);
    reprendre(b.partie);
    expect(b.partie.s.miniJeu?.departs).toEqual(["j4"]);
    b.horloge.avancer(reste - 100);
    expect(b.partie.s.miniJeu?.sousPhase).toBe("jeu");
    b.horloge.avancer(100);
    expect(b.partie.s.miniJeu?.sousPhase).toBe("resultats");
  });

  it("« suite » termine le jeu avec les réponses reçues, « sauter » l’annule avec le même gain pour tous", () => {
    const b = banc3();
    jusquAuJeu(b);
    preparerPassage(b.partie, "suite").appliquer();
    expect(b.partie.s.miniJeu?.sousPhase).toBe("resultats");
    expect(b.partie.s.miniJeu?.classement).toHaveLength(3);

    const c = banc3();
    jusquAuJeu(c);
    const pieces = c.partie.s.joueurs.map((j) => j.pieces);
    preparerPassage(c.partie, "sauter").appliquer();
    expect(c.partie.s.phase).toBe("recompenses");
    const gains = c.partie.s.joueurs.map((j, i) => j.pieces - (pieces[i] as number));
    expect(new Set(gains).size).toBe(1);
    expect(gains[0]).toBeGreaterThan(0);
  });

  it("revenir au début du mini-jeu le relance avec les mêmes joueurs, téléphones branchés", () => {
    const b = banc3();
    jusquAuJeu(b);
    const { numero } = sauvegarde(b, "début\u00A0: mini-jeu");
    avancerJusquaPhase(b, "annonce_tour");
    const tour = b.partie.s.tour;
    preparerRetour(b.partie, numero).appliquer();
    expect(b.partie.s.tour).toBe(tour - 1);
    expect(b.partie.miniJeuEnCours).toBeNull();
    reprendre(b.partie);
    expect(b.partie.s.phase).toBe("mini_jeu");
    jusquAuJeu(b);
    expect(b.partie.s.miniJeu?.participants).toHaveLength(3);
    expect(b.partie.s.miniJeu?.departs).toEqual([]);
  });
});

describe("corrections", () => {
  it("rend des pièces, un Blink et un objet, change la case, et l’annonce sans nommer l’objet", () => {
    const b = banc3();
    installer(b, { j2: { position: "A2", pieces: 4, blinks: 1, inventaire: ["ancre"] } });
    const prep = preparerCorrection(b.partie, { joueurId: "j2", pieces: 10, blinks: 1, objetsAjoutes: ["Clé de navette"], objetsRetires: ["ancre"], case: "a5" });
    expect(b.partie.joueur("j2").pieces).toBe(4); // montrer sans faire
    expect(prep.avant).toMatchObject({ pieces: 4, blinks: 1, objets: ["Ancre"], case: "A2" });
    expect(prep.apres).toMatchObject({ pieces: 14, blinks: 2, objets: ["Clé de navette"], case: "A5" });
    prep.appliquer();
    expect(b.partie.joueur("j2")).toMatchObject({ pieces: 14, blinks: 2, inventaire: ["cle_navette"], position: "A5" });
    const [annonce] = publicDe(b).annoncesSecours ?? [];
    expect(annonce).toContain("Joueur2 récupère 10 pièces, 1 Blink et 1 objet, rend 1 objet, et change de case.");
    expect(annonce).not.toMatch(/Clé|Ancre/);
    b.horloge.avancer(10_000);
    expect(publicDe(b).annoncesSecours).toBeUndefined();
  });

  it.each([
    [{ pieces: -5 }, /n’a que 4 pièces/],
    [{ pieces: 1.5 }, /nombre entier/],
    [{ pieces: Number.NaN }, /nombre entier/],
    [{ pieces: Infinity }, /nombre entier/],
    [{ pieces: 100_000 }, /ressemble à une erreur/],
    [{ blinks: 4 }, /le maximum est 4/],
    [{ blinks: -2 }, /n’a que 1 Blink/],
    [{ blinks: 9 }, /ressemble à une erreur/],
    [{ objetsAjoutes: ["Baguette magique"] }, /n’est pas un objet du jeu/],
    [{ objetsRetires: ["Bouclier"] }, /n’a pas l’objet/],
    [{ objetsAjoutes: ["ancre", "ancre", "ancre", "ancre"] }, /le maximum est/],
    [{ case: "Z99" }, /n’existe pas/],
    [{ case: "A2" }, /ne change rien/],
    [{}, /ne change rien/],
  ])("refuse %j", (demande, attendu) => {
    const b = banc3();
    installer(b, { j2: { position: "A2", pieces: 4, blinks: 1, inventaire: [] } });
    const avant = copie(b.partie.joueur("j2"));
    expect(() => preparerCorrection(b.partie, { joueurId: "j2", ...demande })).toThrow(attendu);
    expect(b.partie.joueur("j2")).toEqual(avant);
  });

  it("deux corrections de suite s’ajoutent, puis s’annulent l’une après l’autre sans effacer ce qui a suivi", () => {
    const b = banc3();
    installer(b, { j2: { pieces: 20 } });
    corriger(b, { joueurId: "j2", pieces: 10 });
    corriger(b, { joueurId: "j2", pieces: -5 });
    expect(b.partie.joueur("j2").pieces).toBe(25);
    expect(publicDe(b).annoncesSecours).toHaveLength(2);
    b.partie.joueur("j2").pieces += 7; // le jeu continue
    preparerAnnulation(b.partie).appliquer();
    expect(b.partie.joueur("j2").pieces).toBe(37);
    preparerAnnulation(b.partie, 1).appliquer();
    expect(b.partie.joueur("j2").pieces).toBe(27);
    expect(() => preparerAnnulation(b.partie, 1)).toThrow(/déjà annulée/);
  });

  it("vaut encore après un redémarrage et après une nouvelle partie du même tour", () => {
    const b = banc3();
    const depart = b.partie.joueur("j2").pieces;
    lancerDeImpose(b, 1);
    corriger(b, { joueurId: "j2", pieces: 12 });
    const r = redemarrer(b);
    expect(r.partie.joueur("j2").pieces).toBe(depart + 12);
    preparerPassage(b.partie, "rejouer").appliquer();
    expect(b.partie.joueur("j2").pieces).toBe(depart + 12);
    expect(b.partie.s.joueurActifId).toBe("j1");
    expect(b.partie.s.etape).toBe("annonce");
  });

  it("pendant le tour du joueur visé : pièces oui, case non tant que son pion avance", () => {
    const b = banc3();
    b.partie.s.caseBlink = "A20";
    installer(b, { j1: { position: "A2", pieces: 5 } });
    lancerDeImpose(b, 6);
    avancerJusquaEtape(b, "route", "j1");
    corriger(b, { joueurId: "j1", pieces: 10 });
    expect(b.partie.joueur("j1").pieces).toBe(15);
    expect(() => preparerCorrection(b.partie, { joueurId: "j1", case: "A1" })).toThrow(/en plein déplacement/);
    expect(preparerCorrection(b.partie, { joueurId: "j2", case: "A1" }).apres.case).toBe("A1");
  });

  it("retirer l’objet qu’un joueur est en train d’utiliser referme le choix de la cible", () => {
    const b = banc3();
    installer(b, { j1: { inventaire: ["ancre"] } });
    b.partie.agir("j1", { type: "utiliser_objet", objet: "ancre" });
    expect(b.partie.joueur("j1").tour.ciblePendante).toBe("ancre");
    corriger(b, { joueurId: "j1", objetsRetires: ["Ancre"] });
    expect(b.partie.joueur("j1").tour.ciblePendante).toBeNull();
    b.partie.agir("j1", { type: "lancer_de" });
  });

  it("marche pour un joueur déconnecté, pas au lobby ni au podium", () => {
    const b = banc3();
    b.partie.deconnecter("j3");
    corriger(b, { joueurId: "j3", pieces: 3 });
    const lobby = creerBanc({ humains: 3 });
    expect(() => preparerCorrection(lobby.partie, { joueurId: "j1", pieces: 1 })).toThrow(/n’a pas commencé/);
    avancerJusquaPhase(b, "podium");
    expect(() => preparerCorrection(b.partie, { joueurId: "j1", pieces: 1 })).toThrow(/classement final/);
  });

  it("déplace le Blink sur une place permise, jamais sur un joueur ni pendant un trajet", () => {
    const b = banc3();
    const places = b.partie.graphe.emplacementsBlink;
    const libre = places.find((c) => c !== b.partie.s.caseBlink) as string;
    const ancienne = b.partie.s.caseBlink;
    expect(() => preparerBlink(b.partie, "Z9")).toThrow(/ne peut pas se poser/);
    expect(() => preparerBlink(b.partie, ancienne)).toThrow(/déjà/);
    installer(b, { j3: { position: libre } });
    expect(() => preparerBlink(b.partie, libre)).toThrow(/jamais sur un joueur/);
    installer(b, { j3: { position: "A2" } });
    preparerBlink(b.partie, libre).appliquer();
    expect(publicDe(b).plateau.caseBlink).toBe(libre);
    preparerAnnulation(b.partie).appliquer();
    expect(b.partie.s.caseBlink).toBe(ancienne);
  });

  it("un message à la télé est nettoyé, borné, et ne trahit pas un objet", () => {
    const b = banc3();
    installer(b, { j2: { inventaire: ["bouclier"] } });
    expect(preparerMessage(b.partie, "  On reprend\n dans une minute !  ").texte).toBe("On reprend dans une minute\u00A0!");
    expect(() => preparerMessage(b.partie, "Attention, Joueur2 a un bouclier")).toThrow(/garde secret/);
    expect(() => preparerMessage(b.partie, "x".repeat(121))).toThrow(/trop long/);
    expect(() => preparerMessage(b.partie, " \n ")).toThrow(/vide/);
    expect(() => mettreEnPause(b.partie, "Il a un Bouclier")).toThrow(/garde secret/);
  });
});

describe("corrections du plateau : cases, Citerne, Pousses", () => {
  it("une case se désigne sans tenir compte des majuscules, embranchements compris", () => {
    const b = bancPotager();
    for (const [dite, vraie] of [["b2b", "B2b"], ["B2B", "B2b"], ["ce1", "CE1"], [" p04 ", "P04"]] as const) {
      expect(preparerCorrection(b.partie, { joueurId: "j2", case: dite }).apres.case).toBe(vraie);
    }
    expect(preparerBlink(b.partie, "b1B").apres.case).toBe("B1b");
    expect(() => preparerBlink(b.partie, "b9z")).toThrow(/ne peut pas se poser/);
  });

  it("le total de la Citerne : tout de suite, au point de reprise, et annulable", () => {
    const b = bancPotager();
    const prep = preparerPlateau(b.partie, { citerne: 32 });
    expect(prep.avant.citerne).toBe(10);
    expect(prep.apres.citerne).toBe(32);
    expect(b.partie.s.citerne).toBe(10); // montrer sans faire
    prep.appliquer();
    expect(b.partie.s.citerne).toBe(32);
    expect(redemarrer(b).partie.s.citerne).toBe(32);
    preparerAnnulation(b.partie).appliquer();
    expect(b.partie.s.citerne).toBe(10);
    expect(() => preparerPlateau(b.partie, { citerne: 41 })).toThrow(/de 0 à 40/);
    expect(() => preparerPlateau(b.partie, { citerne: 10 })).toThrow(/ne change rien/);
  });

  it("une Pousse se rend ou se retire, dans les règles, et l’annulation la rend à son propriétaire", () => {
    const b = bancPotager();
    preparerPlateau(b.partie, { pousse: { case: "b1b", joueurId: "j2" } }).appliquer();
    expect(b.partie.s.pousses).toEqual([{ caseId: "B1b", joueurId: "j2" }]);
    expect(redemarrer(b).partie.s.pousses).toEqual([{ caseId: "B1b", joueurId: "j2" }]);
    expect(() => preparerPlateau(b.partie, { pousse: { case: "B1b", joueurId: "j1" } })).toThrow(/déjà une Pousse/);
    expect(() => preparerPlateau(b.partie, { pousse: { case: "P07", joueurId: "j1" } })).toThrow(/bleue ou rouge/);
    preparerPlateau(b.partie, { pousse: { case: "B1b", joueurId: null } }).appliquer();
    expect(b.partie.s.pousses).toEqual([]);
    preparerAnnulation(b.partie).appliquer();
    expect(b.partie.s.pousses).toEqual([{ caseId: "B1b", joueurId: "j2" }]);
    preparerPlateau(b.partie, { pousse: { case: "P05", joueurId: "j2" } }).appliquer();
    expect(() => preparerPlateau(b.partie, { pousse: { case: "P06", joueurId: "j2" } })).toThrow(/déjà 2 Pousses/);
  });

  it("une Graine se rend comme un autre objet", () => {
    const b = bancPotager();
    corriger(b, { joueurId: "j2", objetsAjoutes: ["Graine"] });
    expect(b.partie.joueur("j2").inventaire).toEqual(["graine"]);
  });
});

describe("partie bloquée", () => {
  it("attendre un joueur n’est pas un blocage, même sans aucun minuteur : le diagnostic dit qui, et depuis quand", () => {
    const b = banc3();
    b.partie.annulerMinuteurs();
    expect(diagnostiquer(b.partie)).toMatchObject({ situation: "en_cours", attend: "Que Joueur1 lance son dé.", resteMs: null });
    b.horloge.avancer(45_000);
    expect(diagnostiquer(b.partie).attend).toBe("Que Joueur1 lance son dé (depuis 45 secondes).");
    b.horloge.avancer(3_600_000);
    expect(diagnostiquer(b.partie)).toMatchObject({ situation: "en_cours", attend: "Que Joueur1 lance son dé (depuis 60 minutes)." });
  });

  it("attendre un absent dont le minuteur s’est perdu en est un : personne ne répondra", () => {
    const b = banc3();
    b.partie.deconnecter("j1");
    expect(diagnostiquer(b.partie).situation).toBe("en_cours"); // il joue seul dans 1,5 s
    b.partie.annulerMinuteurs();
    for (const m of b.partie.minuteursAttente) m.annuler();
    expect(diagnostiquer(b.partie).situation).toBe("bloquee");
    preparerPassage(b.partie, "suite").appliquer();
    expect(b.partie.s.etape).toBe("de");
  });

  it("se voit au diagnostic, et « suite » la remet en route au début du tour", () => {
    const b = banc3();
    b.partie.agir("j1", { type: "lancer_de" });
    b.partie.annulerMinuteurs(); // un bug a perdu le minuteur qui suit le dé
    b.partie.deconnecter("j2");
    expect(diagnostiquer(b.partie).situation).toBe("bloquee");
    b.horloge.avancer(3_600_000);
    expect(b.partie.s.etape).toBe("de");
    preparerPassage(b.partie, "suite").appliquer();
    expect(diagnostiquer(b.partie).situation).toBe("en_cours");
    avancerJusquaPhase(b, "podium");
  });

  it("« suite » joue à la place d’un joueur qui traîne, « sauter » passe au suivant", () => {
    const b = banc3();
    preparerPassage(b.partie, "suite").appliquer();
    expect(b.partie.s.etape).toBe("de");
    preparerPassage(b.partie, "sauter").appliquer();
    expect(b.partie.s.joueurActifId).toBe("j2");
    expect(b.partie.s.etape).toBe("annonce");
  });

  it("passer une étape met fin à la pause", () => {
    const b = banc3();
    mettreEnPause(b.partie, null);
    preparerPassage(b.partie, "suite").appliquer();
    expect(b.partie.enPause).toBe(false);
    expect(b.partie.s.etape).toBe("de");
  });

  it.each(["introduction", "ordre_passage", "annonce_tour", "transition_mini_jeu", "recompenses", "bonus_fin"])("chaque façon de passer sort de la phase %s", (phase) => {
    for (const facon of ["suite", "sauter"] as const) {
      const b = creerBanc({ humains: 3, introduction: true, partie: { botsActifs: false } });
      b.partie.lancer(b.capitaine);
      avancerJusquaPhase(b, phase);
      for (let n = 0; n < 12 && b.partie.s.phase === phase; n++) preparerPassage(b.partie, facon).appliquer();
      expect(b.partie.s.phase).not.toBe(phase);
      avancerJusquaPhase(b, "podium");
    }
  });
});

describe("retour à une sauvegarde", () => {
  it("rejoue le tour d’un joueur avec les mêmes dés, téléphones et télé branchés", () => {
    const b = banc3();
    b.partie.teleArrivee();
    b.partie.agir("j1", { type: "lancer_de" });
    const premier = b.partie.joueur("j1").tour.valeursDe;
    const depart = b.partie.lirePointReprise()?.joueurs[0]?.position;
    avancerJusquaTour(b, "j2");
    const s = sauvegarde(b, "tour de Joueur1");
    expect(s.texte).toBe(`Tour 1 sur ${b.partie.s.toursTotal}, début\u00A0: tour de Joueur1`);
    const version = b.partie.s.version;
    const dernierId = b.rec.evenements.at(-1)?.id;

    preparerRetour(b.partie, s.numero).appliquer();
    expect(b.partie.enPause).toBe(true);
    expect(b.partie.joueur("j1").position).toBe(depart);
    expect(b.partie.s.joueurs.every((j) => j.connecte)).toBe(true);
    expect(b.partie.s.version).toBeGreaterThan(version);
    b.horloge.avancer(600_000);
    expect(b.partie.s.joueurActifId).toBe("j1");

    reprendre(b.partie);
    avancerJusquaTour(b, "j1");
    b.partie.agir("j1", { type: "lancer_de" });
    expect(b.partie.joueur("j1").tour.valeursDe).toEqual(premier);
    const ids = b.rec.evenements.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length); // la télé filtre les doublons : aucun identifiant ne resort
    expect(ids).toContain(dernierId);
  });

  it("garde une correction faite avant, annonce celles qu’il efface, et se défait lui-même", () => {
    const b = banc3();
    corriger(b, { joueurId: "j2", pieces: 10 });
    const numero = listerSauvegardes(b.partie).at(-1)?.numero as number;
    const pieces = b.partie.joueur("j2").pieces;
    avancerJusquaTour(b, "j2");
    corriger(b, { joueurId: "j3", pieces: 7 });
    const plusTard = listerSauvegardes(b.partie).at(-1)?.numero as number;
    const j3 = b.partie.joueur("j3").pieces;
    const prep = preparerRetour(b.partie, numero);
    expect(prep.correctionsPerdues).toEqual(["Correction\u00A0: Joueur3 récupère 7 pièces."]);
    prep.appliquer();
    expect(b.partie.joueur("j2").pieces).toBe(pieces);
    expect(b.partie.joueur("j3").pieces).toBe(j3 - 7);
    preparerRetour(b.partie, plusTard).appliquer(); // on s’est trompé : retour au point d’avant
    expect(b.partie.joueur("j3").pieces).toBe(j3);
    expect(b.partie.s.joueurActifId).toBe("j2");
    reprendre(b.partie);
    avancerJusquaPhase(b, "podium");
  });

  it("depuis le podium : corriger avant les Blinks filants recalcule le classement final", () => {
    const b = banc3();
    avancerJusquaPhase(b, "podium");
    const dernier = b.partie.s.fin?.classement.at(-1)?.joueurId as string;
    preparerRetour(b.partie, sauvegarde(b, "Blinks filants").numero).appliquer();
    expect(b.partie.s.phase).toBe("bonus_fin");
    expect(b.partie.s.fin).toBeNull();
    corriger(b, { joueurId: dernier, blinks: 4 - b.partie.joueur(dernier).blinks });
    reprendre(b.partie);
    avancerJusquaPhase(b, "podium");
    expect(b.partie.s.fin?.classement[0]?.joueurId).toBe(dernier);
    expect(b.partie.s.fin?.blinksFilants.length).toBeGreaterThan(0);
  });

  it("garde un joueur arrivé après la sauvegarde", () => {
    const b = banc3();
    const numero = listerSauvegardes(b.partie).at(-1)?.numero as number;
    const { joueurId } = b.partie.rejoindre("appareil-9");
    const j = b.partie.joueur(joueurId as string);
    b.partie.definirProfil(j.id, { pseudo: "Zoé", astre: j.astre, couleur: j.couleur });
    preparerRetour(b.partie, numero).appliquer();
    expect(b.partie.trouver(j.id)).toMatchObject({ pseudo: "Zoé", premierTourJeu: 2 });
    reprendre(b.partie);
    avancerJusqua(b, () => b.partie.s.tour === 2 && b.partie.s.joueurActifId === j.id);
  });

  it("nouveaux tirages : la graine change ; numéro inconnu : refus", () => {
    const b = banc3();
    const numero = listerSauvegardes(b.partie).at(-1)?.numero as number;
    const graine = b.partie.lirePointReprise()?.rngEtat;
    preparerRetour(b.partie, numero, true).appliquer();
    expect(b.partie.s.rngEtat).not.toBe(graine);
    expect(() => preparerRetour(b.partie, 9999)).toThrow(/n’existe pas/);
  });

  it("après un redémarrage, les sauvegardes gardées en base redeviennent disponibles", () => {
    const b = banc3();
    avancerJusquaTour(b, "j3");
    const enBase = b.partie.sauvegardes.map((s) => ({ heure: s.heure, etat: JSON.parse(s.etat) as EtatMoteur }));
    const r = redemarrer(b, false);
    expect(listerSauvegardes(r.partie)).toHaveLength(1);
    r.partie.chargerSauvegardes(enBase);
    expect(listerSauvegardes(r.partie).map((s) => s.texte)).toEqual(listerSauvegardes(b.partie).map((s) => s.texte));
    preparerRetour(r.partie, sauvegarde(r, "Joueur1").numero).appliquer();
    r.partie.rejoindre("appareil-1");
    reprendre(r.partie);
    avancerJusquaTour(r, "j1");
  });
});

describe("joueur confié à un bot", () => {
  it("le bot joue le tour, le téléphone garde sa place, puis le joueur reprend la main", () => {
    const b = banc3({ partie: { botsActifs: true } });
    preparerConfier(b.partie, "j1").appliquer();
    expect(b.partie.etatPrive("j1")).toMatchObject({ confie: true, actionAttendue: { type: "attente" } });
    expect(publicDe(b).joueurs[0]?.estBot).toBe(true);
    expect(publicDe(b).reglages.modeTest).toBe(false);
    b.horloge.avancer(5000);
    expect(b.partie.joueur("j1").tour.de).not.toBeNull();
    b.partie.deconnecter("j1");
    expect(b.partie.rejoindre("appareil-1")).toMatchObject({ joueurId: "j1", spectateur: false });
    expect(b.partie.joueur("j1").estBot).toBe(true);
    avancerJusquaTour(b, "j2");
    preparerRendre(b.partie, "j1").appliquer();
    expect(b.partie.joueur("j1")).toMatchObject({ estBot: false, connecte: true, appareilId: "appareil-1" });
    expect(b.partie.etatPrive("j1")?.confie).toBeUndefined();
    expect(b.partie.s.capitaineId).toBe("j1"); // le Capitaine d’origine retrouve son rôle
  });

  it("rendu au milieu de son tour, le joueur a le temps de jouer lui-même", () => {
    const b = banc3({ partie: { botsActifs: true } });
    preparerConfier(b.partie, "j1").appliquer();
    preparerRendre(b.partie, "j1").appliquer();
    b.horloge.avancer(5000);
    expect(b.partie.joueur("j1").tour.de).toBeNull();
    b.partie.agir("j1", { type: "lancer_de" });
  });

  it("téléphone absent : rendu, il redevient un absent ; vrai bot : refus", () => {
    const b = creerBanc({ humains: 2, bots: 1 });
    b.partie.lancer(b.capitaine);
    const bot = b.partie.s.joueurs.find((j) => j.estBot)?.id as string;
    expect(() => preparerConfier(b.partie, bot)).toThrow(/déjà un bot/);
    expect(() => preparerRendre(b.partie, bot)).toThrow(/vrai bot/);
    b.partie.deconnecter("j2");
    preparerConfier(b.partie, "j2").appliquer();
    preparerRendre(b.partie, "j2").appliquer();
    expect(b.partie.joueur("j2")).toMatchObject({ estBot: false, connecte: false });
  });

  it("un joueur confié peut quitter pour de bon", () => {
    const b = banc3();
    preparerConfier(b.partie, "j2").appliquer();
    b.partie.quitter("j2");
    expect(b.partie.joueur("j2")).toMatchObject({ estBot: true, appareilId: null, confie: null });
  });
});
