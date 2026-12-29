// Lot E : « à bord » seulement après « Embarquer », quitter la partie, Capitaine stable.
import { describe, expect, it } from "vitest";
import { ErreurJeu } from "../src/moteur/erreurs.js";
import { toursPour } from "../src/moteur/reglages.js";
import { construireEtatPrive, construireEtatPublic } from "../src/moteur/vues.js";
import { avancerJusqua, avancerJusquaEtape, creerBanc } from "./aides.js";

const GRACE_MS = 60_000;

describe("« à bord » seulement après « Embarquer »", () => {
  it("un joueur non validé est absent de la vue publique et des comptes, mais garde sa vue privée", () => {
    const banc = creerBanc({ humains: 2, bots: 1 });
    const avant = construireEtatPublic(banc.partie);
    const toursAvant = banc.partie.s.toursTotal;
    const r = banc.partie.rejoindre("appareil-nouveau");
    const nouveau = banc.partie.joueur(r.joueurId as string);

    const apres = construireEtatPublic(banc.partie);
    expect(apres.joueurs.map((j) => j.id)).toEqual(avant.joueurs.map((j) => j.id));
    expect(apres.classement).not.toContain(nouveau.id);
    expect(banc.partie.participantsPrevus().map((j) => j.id)).not.toContain(nouveau.id);
    expect(banc.partie.s.toursTotal).toBe(toursAvant);

    const prive = construireEtatPrive(banc.partie, nouveau);
    expect(prive.actionAttendue).toEqual({ type: "profil" });
    expect(prive.profilPropose).not.toBeNull();
    expect(prive.astresPris).toHaveLength(3);

    banc.partie.definirProfil(nouveau.id, { pseudo: "Arrivé", astre: nouveau.astre, couleur: nouveau.couleur });
    expect(construireEtatPublic(banc.partie).joueurs.map((j) => j.id)).toContain(nouveau.id);
    expect(banc.partie.participantsPrevus().map((j) => j.id)).toContain(nouveau.id);
  });

  it("les astres pris sont ceux des joueurs validés, et le non-validé ne bloque pas lancer", () => {
    const banc = creerBanc({ humains: 2, bots: 1 });
    const r = banc.partie.rejoindre("appareil-indecis");
    const indecis = banc.partie.joueur(r.joueurId as string);
    const autre = banc.partie.rejoindre("appareil-autre");
    const second = banc.partie.joueur(autre.joueurId as string);
    // Un joueur qui choisit encore ne retient aucun astre aux yeux des autres.
    expect(construireEtatPrive(banc.partie, second).astresPris).toHaveLength(3);

    expect(() => banc.partie.lancer(banc.capitaine)).not.toThrow(ErreurJeu);
    // Les non-validés connectés restent comme arrivants en retard : ni actifs, ni dans le dé d’ordre.
    expect(banc.partie.actifs().map((j) => j.id)).toHaveLength(3);
    expect(banc.partie.actifs().map((j) => j.id)).not.toContain(indecis.id);
    expect(banc.partie.s.ordreAttendus).not.toContain(second.id);
    expect(banc.partie.trouver(indecis.id)?.profilValide).toBe(false);
  });

  it("il manque toujours de vrais joueurs validés : pas assez de joueurs", () => {
    const banc = creerBanc({ humains: 1 });
    banc.partie.rejoindre("appareil-indecis");
    expect(() => banc.partie.lancer(banc.capitaine)).toThrowError(/au moins/);
  });
});

describe("quitter la partie", () => {
  it("dans le lobby : le joueur est retiré et les réglages recalculés", () => {
    const banc = creerBanc({ humains: 3, bots: 1 });
    const parti = banc.partie.s.joueurs.find((j) => !j.estBot && j.id !== banc.capitaine)!;
    // Valeur impossible : seul un vrai recalcul la remplace, même si deux effectifs donnent le même nombre de tours.
    banc.partie.s.toursTotal = -1;
    banc.partie.quitter(parti.id);
    expect(banc.partie.s.joueurs.some((j) => j.id === parti.id)).toBe(false);
    expect(banc.rec.etats.at(-1)?.joueurs.map((j) => j.id)).not.toContain(parti.id);
    expect(banc.partie.s.toursTotal).toBe(toursPour(banc.partie.s.dureeMinutes, banc.partie.s.joueurs.length));
  });

  it("en partie : un bot prend sa place avec tout ce qu’il avait, et la partie avance sans attendre le chrono", () => {
    const banc = creerBanc({ humains: 3, bots: 0 });
    banc.partie.lancer(banc.capitaine);
    avancerJusqua(banc, () => banc.partie.s.phase === "tour_joueur" && banc.partie.s.etape === "choix");
    const id = banc.partie.s.joueurActifId as string;
    const joueur = banc.partie.joueur(id);
    joueur.pieces = 17;
    joueur.blinks = 2;
    joueur.inventaire = ["bouclier"];
    const avant = { pseudo: joueur.pseudo, astre: joueur.astre, couleur: joueur.couleur, position: joueur.position, pieces: 17, blinks: 2 };
    const tour = banc.partie.s.tour;

    banc.partie.quitter(id);
    const apres = banc.partie.joueur(id);
    expect(apres.estBot).toBe(true);
    expect(apres.appareilId).toBeNull();
    expect({ pseudo: apres.pseudo, astre: apres.astre, couleur: apres.couleur, position: apres.position, pieces: apres.pieces, blinks: apres.blinks }).toEqual(avant);
    expect(apres.inventaire).toEqual(["bouclier"]);
    const vue = banc.rec.etats.at(-1)!.joueurs.find((j) => j.id === id)!;
    expect(vue.estBot).toBe(true);
    expect(vue.pseudo).toBe(avant.pseudo);

    // Le bot joue lui-même son tour : en moins de 20 s (le chrono de choix est bien plus long), l’étape a changé.
    banc.horloge.avancer(20_000);
    const encore = banc.partie.s.phase === "tour_joueur" && banc.partie.s.joueurActifId === id && banc.partie.s.etape === "choix";
    expect(encore).toBe(false);
    expect(apres.tour.de !== null || banc.partie.s.joueurActifId !== id || banc.partie.s.tour > tour).toBe(true);
  });

  it("en partie : le bot reprend aussi la route, le Blink et la Station, et la partie va jusqu’au tour suivant", () => {
    const banc = creerBanc({ humains: 3, bots: 0 });
    banc.partie.lancer(banc.capitaine);
    const humain = banc.partie.s.joueurs.find((j) => j.id !== banc.capitaine)!;
    avancerJusquaEtape(banc, "choix", humain.id);
    banc.partie.quitter(humain.id);
    // Les autres joueurs humains jouent par défaut (délais d’étape), le bot joue seul : on atteint le tour 2.
    avancerJusqua(banc, () => banc.partie.s.tour >= 2 && banc.partie.s.phase === "tour_joueur");
    expect(banc.partie.s.tour).toBeGreaterThanOrEqual(2);
    expect(banc.partie.joueur(humain.id).estBot).toBe(true);
  });

  it("quitter sans avoir choisi son profil, en partie : il disparaît, aucun bot ne le remplace", () => {
    const banc = creerBanc({ humains: 3, bots: 0 });
    const r = banc.partie.rejoindre("appareil-indecis");
    banc.partie.lancer(banc.capitaine);
    avancerJusqua(banc, () => banc.partie.s.phase === "tour_joueur");
    expect(banc.partie.s.joueurs).toHaveLength(4);
    banc.partie.quitter(r.joueurId as string);
    expect(banc.partie.s.joueurs.map((j) => j.id)).not.toContain(r.joueurId);
    avancerJusqua(banc, () => banc.partie.s.tour === 2);
    expect(banc.partie.s.ordre).toHaveLength(3);
  });

  it("quitter au milieu d’un tour survit à un redémarrage : c’est toujours un bot, et le Capitaine a changé", () => {
    const banc = creerBanc({ humains: 4, bots: 0 });
    banc.partie.lancer(banc.capitaine);
    avancerJusqua(banc, () => banc.partie.s.phase === "tour_joueur" && banc.partie.s.etape === "choix");
    const parti = banc.capitaine;
    banc.partie.quitter(parti);
    const nouveau = banc.partie.s.capitaineId;
    expect(nouveau).not.toBe(parti);
    const etat = banc.partie.instantaneArret();
    expect(etat.joueurs.find((j) => j.id === parti)).toMatchObject({ estBot: true, appareilId: null, connecte: true });
    expect(etat.capitaineId).toBe(nouveau);
  });

  it("quitter pendant l’ordre de passage : le bot lance son dé", () => {
    const banc = creerBanc({ humains: 3, bots: 0 });
    banc.partie.lancer(banc.capitaine);
    const humain = banc.partie.s.joueurs.find((j) => j.id !== banc.capitaine)!;
    expect(banc.partie.s.phase).toBe("ordre_passage");
    banc.partie.quitter(humain.id);
    banc.horloge.avancer(10_000);
    expect(banc.partie.s.ordreAttendus).not.toContain(humain.id);
  });

  it("le Capitaine qui quitte : le rôle passe au premier arrivé encore présent, sans retour", () => {
    const banc = creerBanc({ humains: 3, bots: 1 });
    banc.partie.quitter(banc.capitaine);
    expect(banc.partie.s.capitaineId).toBe("j2");
    expect(banc.rec.evenements.some((e) => e.type === "message" && e.texte === "Joueur2 devient Capitaine.")).toBe(true);
    // En partie : même règle.
    const banc2 = creerBanc({ humains: 3 });
    banc2.partie.lancer(banc2.capitaine);
    banc2.partie.quitter(banc2.capitaine);
    expect(banc2.partie.s.capitaineId).toBe("j2");
    banc2.horloge.avancer(5 * GRACE_MS);
    expect(banc2.partie.s.capitaineId).toBe("j2");
  });

  it("le dernier humain quitte : plus de Capitaine, le premier qui embarque le devient", () => {
    const banc = creerBanc({ humains: 1, bots: 2 });
    banc.partie.quitter(banc.capitaine);
    expect(banc.partie.s.capitaineId).toBeNull();
    const r = banc.partie.rejoindre("appareil-suivant");
    expect(banc.partie.s.capitaineId).toBeNull();
    const j = banc.partie.joueur(r.joueurId as string);
    banc.partie.definirProfil(j.id, { pseudo: "Suivant", astre: j.astre, couleur: j.couleur });
    expect(banc.partie.s.capitaineId).toBe(j.id);
  });
});

describe("Capitaine stable", () => {
  it("rechargement du téléphone : le rôle ne bouge pas", () => {
    const banc = creerBanc({ humains: 3 });
    banc.partie.deconnecter("j1");
    banc.partie.rejoindre("appareil-1");
    expect(banc.partie.s.capitaineId).toBe("j1");
    // Même sans reconnexion immédiate, le rôle reste au Capitaine.
    banc.partie.deconnecter("j1");
    banc.horloge.avancer(3000);
    expect(banc.partie.s.capitaineId).toBe("j1");
    banc.partie.rejoindre("appareil-1");
    expect(banc.partie.s.capitaineId).toBe("j1");
  });

  it("déconnexion de 10 s : le rôle ne bouge pas", () => {
    const banc = creerBanc({ humains: 3 });
    banc.partie.deconnecter("j1");
    banc.horloge.avancer(10_000);
    expect(banc.partie.s.capitaineId).toBe("j1");
    banc.partie.rejoindre("appareil-1");
    expect(banc.partie.s.capitaineId).toBe("j1");
    expect(banc.rec.evenements.some((e) => e.type === "message" && /Capitaine/.test(e.texte))).toBe(false);
  });

  it("déconnexion de 70 s : passation à l’échéance du délai de grâce, puis retour du rôle à la reconnexion", () => {
    const banc = creerBanc({ humains: 3 });
    banc.partie.deconnecter("j1");
    banc.horloge.avancer(GRACE_MS - 1000);
    expect(banc.partie.s.capitaineId).toBe("j1");
    banc.horloge.avancer(11_000);
    expect(banc.partie.s.capitaineId).toBe("j2");
    expect(banc.rec.etats.at(-1)?.capitaineId).toBe("j2");
    expect(banc.rec.evenements.some((e) => e.type === "message" && e.texte === "Joueur2 devient Capitaine.")).toBe(true);

    banc.partie.rejoindre("appareil-1");
    expect(banc.partie.s.capitaineId).toBe("j1");
    expect(banc.rec.evenements.some((e) => e.type === "message" && e.texte === "Joueur1 redevient Capitaine.")).toBe(true);
  });

  it("le délai de grâce survit aux changements de phase (pas de minuteur perdu)", () => {
    const banc = creerBanc({ humains: 3, bots: 0 });
    banc.partie.lancer(banc.capitaine);
    banc.partie.deconnecter("j1");
    banc.horloge.avancer(GRACE_MS + 1000);
    expect(banc.partie.s.capitaineId).toBe("j2");
  });

  it("seul le premier arrivé parmi les connectés reprend le rôle après la grâce", () => {
    const banc = creerBanc({ humains: 3 });
    banc.partie.deconnecter("j1");
    banc.partie.deconnecter("j2");
    banc.horloge.avancer(GRACE_MS + 1000);
    expect(banc.partie.s.capitaineId).toBe("j3");
    banc.partie.rejoindre("appareil-2");
    // j1 reste absent (au-delà de la grâce) : j2, premier arrivé parmi les connectés, prend le rôle.
    expect(banc.partie.s.capitaineId).toBe("j2");
  });

  it("partie entièrement déconnectée : rôle réattribué au premier retour", () => {
    const banc = creerBanc({ humains: 2 });
    banc.partie.deconnecter("j1");
    banc.partie.deconnecter("j2");
    expect(banc.partie.s.capitaineId).toBeNull();
    banc.partie.rejoindre("appareil-2");
    expect(banc.partie.s.capitaineId).toBe("j1");
  });
});
