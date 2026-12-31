// Robustesse du socle (audit hors mini-jeux) : identifiants d’événements uniques à travers les reprises, transaction
// en échec, échéance conservée au retour d’un joueur, joueurs écartés au lancement, arrivants sans profil, remise à
// zéro au lancement et au retour au lobby, premier Blink, reprise suspendue, minuteur du Capitaine, durée d’une manche.
import { dureeMs, type Evenement } from "@blink/shared";
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { HorlogeSimulee } from "../src/moteur/horloge.js";
import { Partie } from "../src/moteur/partie.js";
import { GRAPHE } from "../src/moteur/plateau.js";
import { REGLAGES, dureeTourSecondes, type Reglages } from "../src/moteur/reglages.js";
import type { EtatMoteur } from "../src/moteur/types.js";
import { EVENEMENTS_GARDES_MEMOIRE, PersistanceMemoire } from "../src/persistance/memoire.js";
import { avancerJusqua, avancerJusquaPhase, avancerJusquaTour, banc3, creerBanc, enregistreur, jouerOrdrePassage } from "./aides.js";

let erreurs: MockInstance;
beforeEach(() => {
  erreurs = vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  erreurs.mockRestore();
});

function restaurer(etat: EtatMoteur, options: { attendreRetourHumain?: boolean } = {}) {
  const h = new HorlogeSimulee();
  const { ecouteur, rec } = enregistreur();
  const instantanes: EtatMoteur[] = [];
  ecouteur.instantane = (e) => instantanes.push(JSON.parse(JSON.stringify(e)) as EtatMoteur);
  const p = Partie.restaurer({ code: "ABCD", horloge: h, ecouteur, botsActifs: false }, JSON.parse(JSON.stringify(etat)) as EtatMoteur, options);
  return { p, h, rec, instantanes };
}

describe("identifiants d’événements uniques à travers les reprises", () => {
  it("après une reprise (redémarrage), aucun identifiant déjà émis ne ressort", () => {
    const banc = banc3();
    avancerJusquaTour(banc, "j2");
    const avant = new Set(banc.rec.evenements.map((e) => e.id));
    expect(avant.size).toBeGreaterThan(3);
    // L’instantané d’arrêt est le point de reprise (début du tour de j2) : son compteur est en retard sur les émissions.
    const etat = banc.partie.instantaneArret();
    const a = restaurer(etat);
    a.p.s.joueurs.forEach((j) => (j.connecte = true));
    for (let t = 0; t < 400; t++) a.h.avancer(100);
    const apres = a.rec.evenements.map((e) => e.id);
    expect(apres.length).toBeGreaterThan(0);
    expect(apres.filter((id) => avant.has(id))).toEqual([]);
    expect(new Set(apres).size).toBe(apres.length);
    // L’instantané écrit dès la reprise porte la nouvelle époque : une seconde reprise passe à l’époque suivante.
    expect(a.instantanes[0]?.epoqueEvenements).toBe(1);
    const b = restaurer(a.p.instantaneArret());
    b.p.s.joueurs.forEach((j) => (j.connecte = true));
    for (let t = 0; t < 400; t++) b.h.avancer(100);
    const deuxieme = b.rec.evenements.map((e) => e.id);
    expect(deuxieme.length).toBeGreaterThan(0);
    expect(deuxieme.filter((id) => avant.has(id) || apres.includes(id))).toEqual([]);
    expect(b.p.s.epoqueEvenements).toBe(2);
  });

  it("après une exception dans un minuteur (retour au point de reprise), le compteur ne recule pas", () => {
    const banc = banc3();
    const p = banc.partie;
    const compteur = p.s.compteurEvenements;
    const emis = new Set(banc.rec.evenements.map((e) => e.id));
    let jete = "";
    p.planifier(100, () => {
      jete = p.evenement({ type: "message", texte: "jamais diffusé" });
      throw new Error("moteur");
    });
    expect(() => banc.horloge.avancer(200)).not.toThrow();
    // Transaction en échec : l’événement n’a pas été diffusé.
    expect(banc.rec.evenements.some((e) => e.id === jete)).toBe(false);
    expect(p.s.compteurEvenements).toBeGreaterThan(compteur);
    for (let t = 0; t < 100; t++) banc.horloge.avancer(100);
    const nouveaux = banc.rec.evenements.map((e) => e.id).filter((id) => !emis.has(id));
    expect(nouveaux.length).toBeGreaterThan(0);
    expect(nouveaux).not.toContain(jete);
    expect(new Set(banc.rec.evenements.map((e) => e.id)).size).toBe(banc.rec.evenements.length);
  });

  it("une exception hors ErreurJeu dans une transaction ne diffuse ni événements ni état", () => {
    const banc = banc3();
    const p = banc.partie;
    const nbEtats = banc.rec.etats.length;
    const nbEvts = banc.rec.evenements.length;
    expect(() =>
      p.transaction(() => {
        p.evenement({ type: "message", texte: "perdu" });
        p.s.tour = 99;
        throw new Error("bogue");
      }),
    ).toThrow("bogue");
    expect(banc.rec.evenements.length).toBe(nbEvts);
    expect(banc.rec.etats.length).toBe(nbEtats);
    expect(p.fileEvenements).toEqual([]);
  });
});

describe("deux connexions du même appareil : l’attente de l’étape est conservée", () => {
  it("un retour (seconde connexion) ne remet pas l’attente à zéro, et ne lance rien", () => {
    const banc = banc3();
    const p = banc.partie;
    expect(p.s.etape).toBe("choix");
    const attente = p.etatPublic().attente;
    expect(attente).toEqual({ joueurs: ["j1"], depuis: banc.horloge.maintenant() });
    banc.horloge.avancer(5000);
    // Le même appareil se connecte une seconde fois (autre onglet) : j1 est déjà connecté.
    p.rejoindre("appareil-1");
    p.rejoindre("appareil-1");
    expect(p.etatPublic().attente).toEqual(attente);
    banc.horloge.avancer(60_000);
    expect(p.joueur("j1").tour.de).toBeNull();
  });

  it("déconnexion puis retour : 1,5 s pendant l’absence, puis plus aucun délai", () => {
    const banc = banc3();
    const p = banc.partie;
    banc.horloge.avancer(3000);
    p.deconnecter("j1");
    banc.horloge.avancer(500);
    p.rejoindre("appareil-1");
    banc.horloge.avancer(60_000);
    expect(p.joueur("j1").tour.de).toBeNull();
    p.deconnecter("j1");
    banc.horloge.avancer(dureeMs("auto_absent") - 100);
    expect(p.joueur("j1").tour.de).toBeNull();
    banc.horloge.avancer(200);
    expect(p.joueur("j1").tour.de).not.toBeNull();
  });
});

describe("joueurs écartés au lancement et arrivants sans profil", () => {
  it("un humain connecté sans profil au lancement devient arrivant en retard, puis embarque", () => {
    const banc = creerBanc({ humains: 2, bots: 1, partie: { botsActifs: false } });
    const p = banc.partie;
    const r = p.rejoindre("appareil-indecis");
    const id = r.joueurId as string;
    p.deconnecter(p.rejoindre("appareil-absent").joueurId as string);
    p.lancer(banc.capitaine);
    const j = p.joueur(id);
    // Toujours dans la partie (pas de « Joueur inconnu »), invité à finir son profil, hors du dé d’ordre.
    expect(p.s.joueurs.map((x) => x.id)).toContain(id);
    expect(p.s.joueurs.some((x) => x.appareilId === "appareil-absent")).toBe(false);
    expect(p.etatPrive(id)?.actionAttendue).toEqual({ type: "profil" });
    expect(p.estActif(j)).toBe(false);
    expect(p.s.ordreAttendus).not.toContain(id);
    expect(j.position).toBe(p.graphe.ids[0]);
    expect(j.pieces).toBe(REGLAGES.pieces_depart);
    jouerOrdrePassage(banc);
    expect(p.s.ordre).not.toContain(id);
    // Il valide son profil au tour 1 : il entre au tour suivant, en dernier.
    avancerJusqua(banc, () => p.s.tour === 1 && p.s.phase === "tour_joueur");
    p.definirProfil(id, { pseudo: "Indécis", astre: j.astre, couleur: j.couleur });
    expect(j.premierTourJeu).toBe(2);
    expect(p.estActif(j)).toBe(false);
    avancerJusqua(banc, () => p.s.tour === 2 && p.s.phase === "tour_joueur");
    expect(p.estActif(j)).toBe(true);
    expect(p.s.ordre[p.s.ordre.length - 1]).toBe(id);
  });

  it("un arrivant en retard sans profil n’entre pas dans l’ordre de passage tant qu’il n’a pas embarqué", () => {
    const banc = banc3();
    const p = banc.partie;
    const r = p.rejoindre("appareil-tardif");
    const id = r.joueurId as string;
    avancerJusqua(banc, () => p.s.tour === 3 && p.s.phase === "tour_joueur");
    expect(p.s.ordre).not.toContain(id);
    expect(p.estActif(p.joueur(id))).toBe(false);
    expect(p.actifs().map((j) => j.id)).not.toContain(id);
    const j = p.joueur(id);
    p.definirProfil(id, { pseudo: "Tardif", astre: j.astre, couleur: j.couleur });
    expect(p.estActif(j)).toBe(false); // pas au milieu de la manche en cours
    avancerJusqua(banc, () => p.s.tour === 4 && p.s.phase === "tour_joueur");
    expect(p.s.ordre).toEqual(["j1", "j2", "j3", id]);
    expect(p.estActif(j)).toBe(true);
  });
});

describe("fin de partie avec un arrivant en retard resté sans profil (diagnostic e2e)", () => {
  it("récompenses sans réponse, Blinks filants et podium se déroulent ; l’arrivant non embarqué n’est pas classé", () => {
    const banc = banc3({ partie: { botsActifs: false } });
    const p = banc.partie;
    p.s.toursTotal = 2;
    const tardif = p.rejoindre("appareil-tardif").joueurId as string;
    // Les gains du mini-jeu : le gagnant ne choisit pas son objet gratuit, le Capitaine finit par passer.
    avancerJusquaPhase(banc, "recompenses");
    avancerJusqua(banc, () => p.s.phase !== "recompenses", 60_000);
    avancerJusquaPhase(banc, "bonus_fin");
    expect(p.s.fin).not.toBeNull();
    avancerJusquaPhase(banc, "podium");
    expect(p.s.fin?.classement.map((c) => c.joueurId)).toEqual(expect.arrayContaining(["j1", "j2", "j3"]));
    expect(p.s.fin?.classement.map((c) => c.joueurId)).not.toContain(tardif);
  });

  it("les Blinks filants sont tirés parmi les joueurs embarqués, même avec un humain sans profil", () => {
    const banc = banc3({ partie: { botsActifs: false } });
    const p = banc.partie;
    p.s.toursTotal = 1;
    p.rejoindre("appareil-tardif");
    for (const j of p.s.joueurs) if (j.profilValide) j.pieces = 30; // Tirelire
    p.joueur("j3").pieces = 90; // premier de la Tirelire, quoi que donne le mini-jeu
    for (const id of ["j1", "j2"]) p.joueur(id).stats.victoiresMiniJeu = 2; // As des mini-jeux
    avancerJusquaPhase(banc, "bonus_fin");
    const categories = p.s.fin?.blinksFilants.map((b) => b.categorie) ?? [];
    expect([...categories].sort()).toEqual(["roi_mini_jeux", "tirelire"]);
  });
});

describe("remise à zéro des restes de la partie précédente", () => {
  it("lancer remet à zéro rattrapage, tirage, offre de la Station et ordre", () => {
    const banc = creerBanc({ humains: 3, partie: { botsActifs: false } });
    const p = banc.partie;
    Object.assign(p.s, {
      rattrapageActif: true,
      enRattrapage: ["j1"],
      tirage: { j1: 0.5 },
      offreTour: [{ objet: "bouclier", stock: 1, prixBase: 11 }],
      ordrePriorite: ["j2"],
      blinkAchete: true,
      blinkEnvole: true,
      annonceFaite: true,
      termineLe: 123,
    });
    p.lancer(banc.capitaine);
    expect(p.s.rattrapageActif).toBe(false);
    expect(p.s.enRattrapage).toEqual([]);
    expect(p.s.tirage).toEqual({});
    expect(p.s.offreTour).toEqual([]);
    expect(p.s.ordrePriorite).toEqual([]);
    expect(p.s.blinkAchete).toBe(false);
    expect(p.s.blinkEnvole).toBe(false);
    expect(p.s.termineLe).toBeNull();
  });

  it("rejouer depuis le podium remet à zéro les champs de fin et de rattrapage", () => {
    const banc = creerBanc({ humains: 1, bots: 2, graine: 7 });
    const p = banc.partie;
    p.definirDuree(banc.capitaine, 60);
    p.lancer(banc.capitaine);
    p.s.toursTotal = 1;
    avancerJusquaPhase(banc, "podium");
    Object.assign(p.s, { rattrapageActif: true, enRattrapage: ["j2"], tirage: { j2: 1 }, offreTour: [{ objet: "ancre", stock: 2, prixBase: 13 }] });
    p.rejouer(banc.capitaine);
    expect(p.s.phase).toBe("lobby");
    expect(p.s.rattrapageActif).toBe(false);
    expect(p.s.enRattrapage).toEqual([]);
    expect(p.s.tirage).toEqual({});
    expect(p.s.offreTour).toEqual([]);
    expect(p.s.recompenses).toBeNull();
    expect(p.s.fin).toBeNull();
  });
});

describe("premier Blink", () => {
  it("est posé sur P11 sur le Potager de Saturne, comme dans l’ancienne simulation", () => {
    expect(GRAPHE.plateau.premierBlink).toBe("P11");
    expect(GRAPHE.emplacementsBlink).toContain("P11");
    expect(REGLAGES.blink.initial).toBe("P11");
    for (const graine of [1, 2, 3, 42]) {
      const banc = creerBanc({ humains: 3, graine, partie: { botsActifs: false, plateau: GRAPHE } });
      banc.partie.lancer(banc.capitaine);
      expect(banc.partie.s.caseBlink).toBe("P11");
    }
  });

  it("sur un plateau sans cet emplacement, il reste tiré parmi les emplacements", () => {
    const banc = creerBanc({ humains: 3, partie: { botsActifs: false } });
    banc.partie.lancer(banc.capitaine);
    expect(banc.partie.graphe.emplacementsBlink).toContain(banc.partie.s.caseBlink);
  });
});

describe("reprise suspendue jusqu’au retour d’un humain", () => {
  it("rien n’avance tant qu’aucun humain n’est revenu ; le premier retour relance la phase", () => {
    const banc = banc3();
    const etat = banc.partie.instantaneArret();
    const { p, h, rec } = restaurer(etat, { attendreRetourHumain: true });
    expect(p.repriseEnAttente).toBe(true);
    const version = p.s.version;
    const phase = p.s.phase;
    for (let t = 0; t < 600; t++) h.avancer(1000);
    expect(p.s.phase).toBe(phase);
    expect(p.s.version).toBe(version);
    expect(rec.evenements.filter((e: Evenement) => e.type === "tour_joueur")).toEqual([]);
    p.rejoindre("appareil-2");
    expect(p.repriseEnAttente).toBe(false);
    expect(rec.evenements.some((e) => e.type === "tour_joueur")).toBe(true);
    for (let t = 0; t < 100; t++) h.avancer(100);
    expect(p.s.etape).not.toBe("annonce");
  });

  it("le premier téléphone revenu ne fait pas jouer les autres : ils ont 15 s pour revenir", () => {
    const banc = creerBanc({ humains: 3, partie: { botsActifs: false } });
    banc.partie.lancer(banc.capitaine);
    expect(banc.partie.s.phase).toBe("ordre_passage");
    const { p, h } = restaurer(banc.partie.instantaneArret(), { attendreRetourHumain: true });
    h.avancer(60_000);
    p.rejoindre("appareil-1");
    h.avancer(10_000);
    expect(p.s.ordreAttendus).toEqual(["j1", "j2", "j3"]);
    p.rejoindre("appareil-2");
    h.avancer(6_000);
    expect(p.s.ordreAttendus).toEqual(["j1", "j2"]); // le troisième n’est pas revenu : la table n’attend plus
  });

  /** Partie coupée en plein mini-jeu, à trois humains, puis reprise : le mini-jeu recommence à son début. */
  function coupeeEnMiniJeu() {
    const banc = creerBanc({ humains: 3, partie: { botsActifs: false } });
    banc.partie.lancer(banc.capitaine);
    avancerJusquaPhase(banc, "mini_jeu");
    const reprise = restaurer(banc.partie.instantaneArret(), { attendreRetourHumain: true });
    expect(reprise.p.s.phase).toBe("mini_jeu");
    reprise.h.avancer(60_000);
    return reprise;
  }

  it("un mini-jeu attend que toute la table soit revenue : personne n’en rate le début", () => {
    const { p, h } = coupeeEnMiniJeu();
    p.rejoindre("appareil-1");
    h.avancer(5_000);
    p.rejoindre("appareil-2");
    h.avancer(5_000);
    expect(p.repriseEnAttente).toBe(true);
    expect(p.miniJeuEnCours).toBeNull();
    p.rejoindre("appareil-3");
    expect(p.repriseEnAttente).toBe(false);
    expect(p.s.miniJeu?.departs).toEqual([]);
  });

  it("un mini-jeu n’attend pas plus de 15 s un joueur rentré chez lui, et le retour du premier fait courir ce délai", () => {
    const { p, h } = coupeeEnMiniJeu();
    p.rejoindre("appareil-1");
    h.avancer(10_000);
    p.rejoindre("appareil-2");
    h.avancer(4_000);
    expect(p.repriseEnAttente).toBe(true);
    h.avancer(1_500);
    expect(p.repriseEnAttente).toBe(false);
    expect(p.s.miniJeu?.departs).toEqual(["j3"]);
  });

  it("le joueur revenu puis reparti pendant l’attente ne fait pas partir le mini-jeu tout seul", () => {
    const { p, h } = coupeeEnMiniJeu();
    p.rejoindre("appareil-1");
    h.avancer(2_000);
    p.deconnecter("j1");
    h.avancer(60_000);
    expect(p.repriseEnAttente).toBe(true);
    p.rejoindre("appareil-1");
    h.avancer(16_000);
    expect(p.repriseEnAttente).toBe(false);
  });

  it("un retour à une sauvegarde pendant l’attente ne fige pas la partie : le délai recommence", () => {
    const { p, h } = coupeeEnMiniJeu();
    p.rejoindre("appareil-1");
    h.avancer(5_000);
    p.annulerMinuteurs(); // ce que fait l’outil de secours en reposant un état
    p.relancerReprise();
    h.avancer(16_000);
    expect(p.repriseEnAttente).toBe(false);
  });

  it("le son de la télé coupé au milieu d’une phase le reste après un redémarrage", () => {
    const banc = banc3({ humains: 3 });
    banc.partie.definirSonTele(banc.capitaine, false);
    expect(restaurer(banc.partie.instantaneArret()).p.s.sonTele).toBe(false);
  });

  it("sans l’option, la partie reprise repart aussitôt (moteur seul)", () => {
    const banc = banc3();
    const { p } = restaurer(banc.partie.instantaneArret());
    expect(p.repriseEnAttente).toBe(false);
    expect(p.s.etape).toBe("annonce");
  });
});

describe("minuteur du Capitaine protégé", () => {
  it("une exception à l’échéance du délai de grâce est journalisée, jamais remontée", () => {
    const banc = creerBanc({ humains: 3, partie: { botsActifs: false } });
    const p = banc.partie;
    p.deconnecter(banc.capitaine);
    const original = p.verifierCapitaine.bind(p);
    p.verifierCapitaine = () => {
      throw new Error("capitaine");
    };
    expect(() => banc.horloge.avancer(61_000)).not.toThrow();
    expect(erreurs).toHaveBeenCalledWith(expect.stringContaining("minuteur capitaine"), expect.any(Error));
    p.verifierCapitaine = original;
  });
});

describe("durée d’une manche lue dans reglages.json", () => {
  it("vaut 18 + 35 × N + 330 et suit les réglages", () => {
    expect(REGLAGES.duree.plateau_base_s).toBe(18);
    expect(REGLAGES.duree.plateau_par_joueur_s).toBe(35);
    expect(REGLAGES.duree.mini_jeu_nominal_s).toBe(330);
    expect(dureeTourSecondes(4)).toBe(18 + 4 * 35 + 330);
    const autres: Reglages = { ...REGLAGES, duree: { ...REGLAGES.duree, plateau_base_s: 10, plateau_par_joueur_s: 20, mini_jeu_nominal_s: 100 } };
    expect(dureeTourSecondes(4, autres)).toBe(10 + 80 + 100);
  });
});

describe("persistance en mémoire bornée", () => {
  it(`garde au plus ${EVENEMENTS_GARDES_MEMOIRE} événements par partie`, async () => {
    const m = new PersistanceMemoire();
    const lot = Array.from({ length: EVENEMENTS_GARDES_MEMOIRE + 50 }, (_, i) => ({ id: `e${i + 1}`, tour: 1, type: "message", texte: "x" }) as Evenement);
    await m.enregistrerEvenements("p1", lot);
    const gardes = m.evenements.get("p1") ?? [];
    expect(gardes).toHaveLength(EVENEMENTS_GARDES_MEMOIRE);
    expect(gardes[gardes.length - 1]?.id).toBe(`e${EVENEMENTS_GARDES_MEMOIRE + 50}`);
    await expect(m.verifier()).resolves.toBeUndefined();
  });
});
