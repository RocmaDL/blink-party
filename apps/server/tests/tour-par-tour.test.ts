// Moteur tour par tour (chantier B2) : ordre de passage, tour d’un joueur, absents, pauses du déplacement.
import { dureeMs, type EtatPrive, type IdCase } from "@blink/shared";
import { describe, expect, it } from "vitest";
import { HorlogeSimulee } from "../src/moteur/horloge.js";
import { dureeRevelationOrdreMs } from "../src/moteur/ordre-passage.js";
import { Partie } from "../src/moteur/partie.js";
import type { EtatMoteur } from "../src/moteur/types.js";
import { construireEtatPublic } from "../src/moteur/vues.js";
import { avancerJusqua, avancerJusquaEtape, avancerJusquaTour, banc3, creerBanc, evenementsDe, fixerPrixBlink, installer, jouerOrdrePassage, lancerDeImpose, type Banc } from "./aides.js";

function prive(banc: Banc, id: string): EtatPrive {
  const p = banc.partie.etatPrive(id);
  if (!p) throw new Error("joueur inconnu");
  return p;
}

describe("ordre de passage", () => {
  it("ordre_tire_une_fois : tous les joueurs, fixé pour la partie, identique au tour 2", () => {
    const banc = creerBanc({ humains: 4, partie: { botsActifs: false } });
    banc.partie.lancer(banc.capitaine);
    expect(banc.partie.s.phase).toBe("ordre_passage");
    expect(prive(banc, "j1").actionAttendue).toEqual({ type: "de_ordre" });
    jouerOrdrePassage(banc);
    const ordre = [...banc.partie.s.ordre];
    expect([...ordre].sort()).toEqual(["j1", "j2", "j3", "j4"]);
    expect(banc.partie.s.phase).toBe("annonce_tour");
    expect(banc.rec.etats.at(-1)?.ordre).toEqual(ordre);
    avancerJusqua(banc, () => banc.partie.s.tour === 2 && banc.partie.s.phase === "annonce_tour");
    expect(banc.partie.s.ordre).toEqual(ordre);
    expect(banc.rec.etats.at(-1)?.ordre).toEqual(ordre);
  });

  it("une égalité est relancée entre les ex æquo seulement", () => {
    const banc = creerBanc({ humains: 3, partie: { botsActifs: false } });
    const valeurs = [3, 3, 5, 2, 6]; // j1 = 3, j2 = 3, j3 = 5 ; relance : j1 = 2, j2 = 6
    const rng = banc.partie.rng;
    const origine = rng.entier.bind(rng);
    rng.entier = () => valeurs.shift() ?? 1;
    banc.partie.lancer(banc.capitaine);
    banc.partie.agir("j1", { type: "lancer_de" });
    banc.partie.agir("j2", { type: "lancer_de" });
    banc.partie.agir("j3", { type: "lancer_de" });
    expect(evenementsDe(banc, "ordre_passage")[0]?.ordre).toEqual([]); // égalité : pas d’ordre encore
    banc.horloge.avancer(dureeRevelationOrdreMs(3, true) + 100);
    expect(banc.partie.s.phase).toBe("ordre_passage");
    expect(banc.partie.s.ordreAttendus).toEqual(["j1", "j2"]);
    expect(prive(banc, "j3").actionAttendue?.type).toBe("attente");
    expect(prive(banc, "j1").actionAttendue?.type).toBe("de_ordre");
    banc.partie.agir("j1", { type: "lancer_de" });
    banc.partie.agir("j2", { type: "lancer_de" });
    rng.entier = origine;
    expect(banc.partie.s.ordre).toEqual(["j3", "j2", "j1"]);
    expect(evenementsDe(banc, "ordre_passage")).toHaveLength(2);
    banc.horloge.avancer(dureeRevelationOrdreMs(3, false) + 100);
    expect(banc.partie.s.phase).toBe("annonce_tour");
  });

  it("un absent voit son dé d’ordre lancé à 1,5 s ; un humain présent n’a pas de délai", () => {
    const banc = creerBanc({ humains: 3, partie: { botsActifs: false } });
    banc.partie.lancer(banc.capitaine);
    const depuis = banc.horloge.maintenant();
    banc.partie.deconnecter("j3");
    banc.horloge.avancer(1400);
    expect(banc.partie.s.ordreAttendus).toContain("j3");
    banc.horloge.avancer(200);
    expect(banc.partie.s.ordreAttendus).not.toContain("j3");
    banc.horloge.avancer(10 * 60_000);
    expect(banc.partie.s.ordreAttendus).toEqual(["j1", "j2"]);
    expect(banc.partie.etatPublic()).toMatchObject({ phaseFinA: null, attente: { joueurs: ["j1", "j2"], depuis } });
  });
});

describe("tour d’un joueur", () => {
  it("un_seul_joueur_actif : seul le joueur actif reçoit mon_tour, les autres attente", () => {
    const banc = banc3();
    expect(banc.partie.s.joueurActifId).toBe("j1");
    expect(prive(banc, "j1").actionAttendue).toMatchObject({ type: "mon_tour", deJaLance: false });
    expect(prive(banc, "j2").actionAttendue).toEqual({ type: "attente" });
    expect(prive(banc, "j3").actionAttendue).toEqual({ type: "attente" });
    expect(() => banc.partie.agir("j2", { type: "lancer_de" })).toThrow(/pas ton tour/);
    const pub = banc.partie.etatPublic();
    expect(pub).toMatchObject({ phase: "tour_joueur", joueurActifId: "j1", etape: "choix" });
    expect(pub.phaseFinA).toBeNull(); // le dé n’a pas de délai
    expect(pub.attente).toEqual({ joueurs: ["j1"], depuis: banc.horloge.maintenant() });
    // Quand j1 a fini, le tour passe à j2.
    avancerJusquaTour(banc, "j2");
    expect(prive(banc, "j2").actionAttendue?.type).toBe("mon_tour");
    expect(prive(banc, "j1").actionAttendue?.type).toBe("attente");
  });

  it("de_sans_delai : sans action, le dé attend ; le Capitaine peut le faire partir", () => {
    const banc = banc3();
    banc.horloge.avancer(10 * 60_000);
    expect(banc.partie.s.etape).toBe("choix");
    expect(banc.partie.joueur("j1").tour.de).toBeNull();
    banc.partie.passerAttente(banc.capitaine);
    expect(banc.partie.s.etape).toBe("de");
    expect(banc.partie.joueur("j1").tour.de).toBeGreaterThanOrEqual(1);
    expect(evenementsDe(banc, "de")).toHaveLength(1);
  });

  it("absent_joue_seul : le joueur actif déconnecté joue après 1,5 s, route par défaut comprise", () => {
    const banc = banc3();
    installer(banc, { j1: { position: "A2" } });
    banc.partie.joueur("j1").tour.modif.deChoisi = 3; // A2 → A3 (fourche) → A4 ou N1a → A5 ou N1b
    banc.partie.deconnecter("j1");
    banc.horloge.avancer(1400);
    expect(banc.partie.s.etape).toBe("choix");
    banc.horloge.avancer(200);
    expect(banc.partie.s.etape).toBe("de");
    // Le reste du tour se joue seul.
    avancerJusquaEtape(banc, "route", "j1");
    expect(banc.partie.joueur("j1").position).toBe("A3");
    expect(prive(banc, "j1").actionAttendue?.type).toBe("route");
    banc.horloge.avancer(1600);
    expect(banc.partie.s.etape).not.toBe("route");
    avancerJusquaTour(banc, "j2");
    expect(["A5", "N1b"]).toContain(banc.partie.joueur("j1").position);
  });

  it("absent_joue_seul : déconnecté avant son tour, il joue 1,5 s après son annonce", () => {
    const banc = banc3();
    banc.partie.deconnecter("j2");
    avancerJusquaEtape(banc, "annonce", "j2");
    banc.horloge.avancer(dureeMs("annonce_joueur")); // annonce
    expect(banc.partie.s.etape).toBe("choix");
    banc.horloge.avancer(1400);
    expect(banc.partie.s.etape).toBe("choix");
    banc.horloge.avancer(200);
    expect(banc.partie.s.etape).toBe("de");
  });

  it("revenu avant 1,5 s, le joueur retrouve tout son temps", () => {
    const banc = banc3();
    banc.partie.deconnecter("j1");
    banc.horloge.avancer(1000);
    banc.partie.rejoindre("appareil-1");
    banc.horloge.avancer(5000);
    expect(banc.partie.s.etape).toBe("choix");
    expect(banc.partie.joueur("j1").tour.de).toBeNull();
  });

  it("pauses_dans_l_ordre : fourche, Blink, halte puis Station, chacune une seule fois et dans l’ordre du chemin", () => {
    const banc = banc3();
    const p = banc.partie;
    p.s.caseBlink = "A5";
    fixerPrixBlink(banc, 10);
    installer(banc, { j1: { position: "A2", pieces: 50 } });
    lancerDeImpose(banc, 6); // A3 (fourche), A4, A5 (Blink), A6, A7, A8 (Station)
    const etapes: string[] = [];
    const suivre = (): void => {
      const e = p.s.etape ?? "";
      if (p.s.joueurActifId === "j1" && etapes.at(-1) !== e) etapes.push(e);
    };
    suivre();
    let blinkApresAchat: IdCase | null = null;
    for (let t = 0; t < 400 && p.s.joueurActifId === "j1"; t++) {
      banc.horloge.avancer(50);
      suivre();
      if (p.s.etape === "route" && p.joueur("j1").tour.routes.length > 0) {
        expect(prive(banc, "j1").actionAttendue).toMatchObject({ type: "route" });
        p.agir("j1", { type: "choisir_route", direction: "A4" });
      } else if (p.s.etape === "blink" && blinkApresAchat === null) {
        expect(p.joueur("j1").position).toBe("A5");
        expect(prive(banc, "j1").actionAttendue).toEqual({ type: "blink", prix: 10, pieces: 50, reste: 40 });
        p.agir("j1", { type: "repondre_blink", acheter: true });
        blinkApresAchat = p.s.caseBlink;
      } else if (p.s.etape === "halte") {
        expect(prive(banc, "j1").actionAttendue).toMatchObject({ type: "halte", lieu: "boutique", enPassant: false });
        p.agir("j1", { type: "repondre_halte", entrer: true });
      } else if (p.s.etape === "station" && p.s.station?.ouverte) {
        expect(p.joueur("j1").position).toBe("A8");
        p.agir("j1", { type: "station_fermer" });
      }
    }
    // (« case » n’apparaît pas : la Station n’a pas d’effet de case, on passe tout de suite à la fin.)
    expect(etapes).toEqual(["de", "deplacement", "route", "deplacement", "blink", "deplacement", "halte", "station", "fin"]);
    // L’achat du Blink le déplace tout de suite.
    expect(blinkApresAchat).not.toBeNull();
    expect(blinkApresAchat).not.toBe("A5");
    expect(evenementsDe(banc, "blink_deplace")).toHaveLength(1);
    expect(p.joueur("j1").blinks).toBe(1);
    // Aucun pas sauté ni répété.
    const pas = evenementsDe(banc, "pas").filter((e) => e.joueurId === "j1");
    expect(pas.map((e) => e.vers)).toEqual(["A3", "A4", "A5", "A6", "A7", "A8"]);
    expect(pas.map((e) => e.restants)).toEqual([5, 4, 3, 2, 1, 0]);
    expect(pas.map((e) => e.de)).toEqual(["A2", "A3", "A4", "A5", "A6", "A7"]);
  });

  it("route et Blink sans délai : le Capitaine passe, la route par défaut est prise et le Blink reste", () => {
    const banc = banc3();
    const p = banc.partie;
    p.s.caseBlink = "A5";
    fixerPrixBlink(banc, 10);
    installer(banc, { j1: { position: "A2", pieces: 50 } });
    lancerDeImpose(banc, 3);
    avancerJusquaEtape(banc, "route", "j1");
    expect(p.s.phaseFinA).toBeNull();
    banc.horloge.avancer(60_000);
    expect(p.s.etape).toBe("route");
    p.passerAttente(banc.capitaine);
    // Joueur qui peut acheter : la route par défaut passe par le Blink (A4 puis A5).
    avancerJusquaEtape(banc, "blink", "j1");
    expect(p.joueur("j1").position).toBe("A5");
    banc.horloge.avancer(60_000);
    expect(p.s.etape).toBe("blink");
    p.passerAttente(banc.capitaine);
    expect(p.joueur("j1")).toMatchObject({ blinks: 0, pieces: 50 });
  });

  it("le Blink n’est pas pris sans assez de pièces ; l’arrêt sur la case ne rapporte rien", () => {
    const banc = banc3();
    const p = banc.partie;
    p.s.caseBlink = "A5";
    fixerPrixBlink(banc, 30);
    installer(banc, { j1: { position: "A2", pieces: 10 } });
    lancerDeImpose(banc, 3);
    avancerJusquaEtape(banc, "route", "j1");
    p.agir("j1", { type: "choisir_route", direction: "A4" });
    avancerJusquaTour(banc, "j2");
    expect(evenementsDe(banc, "blink_achete")).toHaveLength(0);
    expect(p.joueur("j1").pieces).toBe(10);
    expect(p.joueur("j1").position).toBe("A5");
  });

  it("mini_jeu_une_fois_par_manche : le mini-jeu démarre après le dernier joueur de l’ordre, une seule fois", () => {
    const banc = banc3();
    const suite: string[] = [];
    let derniere = "";
    avancerJusqua(
      banc,
      () => {
        const { phase, joueurActifId, tour } = banc.partie.s;
        const cle = phase === "tour_joueur" ? `${phase}:${joueurActifId}` : phase;
        if (cle !== derniere && tour === 1) suite.push(cle);
        derniere = cle;
        return tour === 2;
      },
      undefined,
      50,
    );
    expect(suite).toEqual(["tour_joueur:j1", "tour_joueur:j2", "tour_joueur:j3", "transition_mini_jeu", "mini_jeu", "recompenses"]);
  });

  it("numero_du_clin : la transition annonce le numéro du mini-jeu qui vient, le même que pendant le jeu", () => {
    const banc = banc3();
    for (const attendu of [1, 2]) {
      avancerJusqua(banc, () => banc.partie.s.phase === "transition_mini_jeu", undefined, 50);
      expect(construireEtatPublic(banc.partie).numeroClin).toBe(attendu);
      avancerJusqua(banc, () => banc.partie.s.phase === "mini_jeu", undefined, 50);
      expect(construireEtatPublic(banc.partie).miniJeu?.numero).toBe(attendu);
      expect(construireEtatPublic(banc.partie).numeroClin).toBeNull();
    }
  });

  it("objet_au_debut_du_tour : un objet n’est utilisable que pendant l’étape choix, par le joueur actif", () => {
    const banc = banc3();
    installer(banc, { j1: { inventaire: ["bouclier"] }, j2: { inventaire: ["bouclier"] } });
    expect(prive(banc, "j1").actionAttendue).toMatchObject({ type: "mon_tour", objetsUtilisables: ["bouclier"] });
    expect(() => banc.partie.agir("j2", { type: "utiliser_objet", objet: "bouclier" })).toThrow(/pas ton tour/);
    banc.partie.agir("j1", { type: "utiliser_objet", objet: "bouclier" });
    expect(banc.partie.joueur("j1").tour.modif.bouclier).toBe(true);
    installer(banc, { j1: { inventaire: ["de_double"] } });
    banc.partie.agir("j1", { type: "lancer_de" });
    // Le dé est lancé : plus d’objet.
    expect(() => banc.partie.agir("j1", { type: "utiliser_objet", objet: "de_double" })).toThrow(/avant le dé/);
    expect(prive(banc, "j1").actionAttendue).toMatchObject({ type: "mon_tour", deJaLance: true, objetsUtilisables: [] });
    // Au tour de j2, il peut utiliser le sien.
    avancerJusquaTour(banc, "j2");
    banc.partie.agir("j2", { type: "utiliser_objet", objet: "bouclier" });
    expect(banc.partie.joueur("j2").tour.modif.bouclier).toBe(true);
  });
});

describe("reprise après redémarrage", () => {
  function jusquAuPodium(p: Partie, h: HorlogeSimulee): void {
    for (let t = 0; t < 4 * 3600 * 20 && p.s.phase !== "podium"; t++) h.avancer(50);
    expect(p.s.phase).toBe("podium");
  }

  it("un instantané pris pendant le tour d’un joueur reprend à son annonce, tous les humains absents jouent seuls", () => {
    const banc = banc3({ partie: { botsActifs: true } });
    banc.partie.s.toursTotal = 2;
    avancerJusquaEtape(banc, "deplacement", "j1");
    const copie = JSON.parse(JSON.stringify(banc.partie.s)) as EtatMoteur;
    const h = new HorlogeSimulee();
    const p = Partie.restaurer({ code: "ABCD", horloge: h }, copie);
    expect(p.s.phase).toBe("tour_joueur");
    expect(p.s.joueurActifId).toBe("j1");
    expect(p.s.etape).toBe("annonce");
    expect(p.s.ordre).toEqual(["j1", "j2", "j3"]);
    jusquAuPodium(p, h);
  });

  it("un instantané du moteur simultané (phase « resolution ») reprend au début de la manche", () => {
    const banc = banc3();
    banc.partie.s.toursTotal = 2;
    const copie = JSON.parse(JSON.stringify(banc.partie.s)) as Record<string, unknown>;
    copie["phase"] = "resolution";
    for (const cle of ["ordre", "indexJoueurActif", "joueurActifId", "etape", "pasRestants", "ordreJets", "ordreAttendus"]) delete copie[cle];
    const h = new HorlogeSimulee();
    const p = Partie.restaurer({ code: "ABCD", horloge: h }, copie as unknown as EtatMoteur);
    expect(p.s.phase).toBe("annonce_tour");
    expect(p.s.tour).toBe(1);
    expect(p.s.ordre).toHaveLength(3);
    jusquAuPodium(p, h);
  });
});
