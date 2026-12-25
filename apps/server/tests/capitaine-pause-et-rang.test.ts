// Retours de la première partie (docs/retours/2026-12-22-premiere-partie.md) : le Capitaine met la partie en pause et la
// relance depuis son téléphone, et il peut donner son rang à quelqu’un d’autre.
import { describe, expect, it } from "vitest";
import { HorlogeSimulee } from "../src/moteur/horloge.js";
import { Partie } from "../src/moteur/partie.js";
import { basculerPause, mettreEnPause, reprendre } from "../src/moteur/secours.js";
import type { EtatMoteur } from "../src/moteur/types.js";
import { avancerJusqua, avancerJusquaEtape, creerBanc, enregistreur, type Banc } from "./aides.js";

const GRACE_MS = 60_000;

/** Une partie en cours, au moment où un joueur doit lancer son dé. */
function auTourDe(id = "j1"): Banc {
  const banc = creerBanc({ humains: 3, bots: 1 });
  banc.partie.lancer(banc.capitaine);
  avancerJusquaEtape(banc, "choix", id);
  return banc;
}

const messages = (b: Banc): string[] => b.rec.evenements.flatMap((e) => (e.type === "message" ? [e.texte] : []));

describe("pause par le Capitaine", () => {
  it("arrête le chrono, le dit à tous les écrans, puis rend le temps restant", () => {
    const banc = auTourDe();
    const fin = banc.partie.etatPublic().phaseFinA;
    basculerPause(banc.partie, "j1", true);
    expect(banc.partie.etatPublic().pause).toEqual({ message: null, par: "capitaine" });
    banc.horloge.avancer(3_600_000);
    expect(banc.partie.s.joueurActifId).toBe("j1");
    expect(banc.partie.s.etape).toBe("choix");
    expect(() => banc.partie.agir("j1", { type: "lancer_de" })).toThrowError(/en pause/);
    basculerPause(banc.partie, "j1", false);
    expect(banc.partie.etatPublic().pause).toBeNull();
    expect(banc.partie.etatPublic().phaseFinA).toBe(fin);
    banc.partie.agir("j1", { type: "lancer_de" });
    expect(banc.partie.joueur("j1").tour.de).not.toBeNull();
  });

  it("est réservée au Capitaine, et n’existe ni au lobby ni au podium", () => {
    const banc = creerBanc({ humains: 3 });
    expect(() => basculerPause(banc.partie, "j1", true)).toThrowError(/pas commencé/);
    banc.partie.lancer(banc.capitaine);
    expect(() => basculerPause(banc.partie, "j2", true)).toThrowError(/Capitaine/);
    expect(() => basculerPause(banc.partie, "j1", "oui")).toThrowError();
    expect(banc.partie.enPause).toBe(false);
  });

  it("deux appuis de suite ne font rien de plus, dans un sens comme dans l’autre", () => {
    const banc = auTourDe();
    basculerPause(banc.partie, "j1", true);
    expect(() => basculerPause(banc.partie, "j1", true)).not.toThrow();
    basculerPause(banc.partie, "j1", false);
    expect(() => basculerPause(banc.partie, "j1", false)).not.toThrow();
    expect(banc.partie.enPause).toBe(false);
  });

  it("Capitaine déconnecté pendant sa pause : un autre joueur peut relancer, personne n’est coincé", () => {
    const banc = auTourDe();
    basculerPause(banc.partie, "j1", true);
    expect(() => basculerPause(banc.partie, "j2", false)).toThrowError(/Capitaine/);
    banc.partie.deconnecter("j1");
    basculerPause(banc.partie, "j2", false);
    expect(banc.partie.enPause).toBe(false);
  });

  it("une pause de dépannage ne se lève pas depuis un téléphone, et l’outil peut lever celle du Capitaine", () => {
    const banc = auTourDe();
    mettreEnPause(banc.partie, "On remet le Blink à sa place.");
    expect(() => basculerPause(banc.partie, "j1", false)).toThrowError(/dépannage/);
    basculerPause(banc.partie, "j1", true); // la pause de dépannage garde la main
    expect(banc.partie.etatPublic().pause).toEqual({ message: "On remet le Blink à sa place." });
    reprendre(banc.partie);
    basculerPause(banc.partie, "j1", true);
    reprendre(banc.partie);
    expect(banc.partie.enPause).toBe(false);
  });

  it("survit à un redémarrage du serveur, et le Capitaine revenu la lève", () => {
    const banc = auTourDe();
    basculerPause(banc.partie, "j1", true);
    const { ecouteur } = enregistreur();
    const etat = JSON.parse(JSON.stringify(banc.partie.instantaneArret())) as EtatMoteur;
    const partie = Partie.restaurer({ code: "ABCD", horloge: new HorlogeSimulee(banc.horloge.maintenant() + 1000), ecouteur, botsActifs: false }, etat, { attendreRetourHumain: true });
    expect(partie.etatPublic().pause).toEqual({ message: null, par: "capitaine" });
    partie.rejoindre(banc.partie.joueur("j1").appareilId as string);
    basculerPause(partie, "j1", false);
    expect(partie.enPause).toBe(false);
  });
});

describe("donner le rang de Capitaine", () => {
  it("passe tout de suite, se dit à la télé, et l’ancien Capitaine n’a plus ses commandes", () => {
    const banc = creerBanc({ humains: 3 });
    banc.partie.donnerCapitaine("j1", "j3");
    expect(banc.partie.s.capitaineId).toBe("j3");
    expect(messages(banc)).toContain("Joueur3 devient Capitaine.");
    expect(banc.partie.etatPublic().annoncesSecours).toEqual(["Joueur3 devient Capitaine."]);
    expect(() => banc.partie.definirSonTele("j1", false)).toThrowError(/Capitaine/);
    banc.partie.definirSonTele("j3", false);
    banc.partie.lancer("j3");
    expect(banc.partie.s.phase).not.toBe("lobby");
  });

  it("tient dans la durée : reconnexion, changement de phase, arrivée d’un joueur, redémarrage", () => {
    const banc = auTourDe();
    banc.partie.donnerCapitaine("j1", "j2");
    banc.partie.deconnecter("j1");
    banc.partie.rejoindre(banc.partie.joueur("j1").appareilId as string);
    banc.partie.rejoindre("appareil-nouveau");
    expect(banc.partie.s.capitaineId).toBe("j2");
    const { ecouteur } = enregistreur();
    const etat = JSON.parse(JSON.stringify(banc.partie.instantaneArret())) as EtatMoteur;
    const partie = Partie.restaurer({ code: "ABCD", horloge: new HorlogeSimulee(banc.horloge.maintenant() + 1000), ecouteur, botsActifs: false }, etat, { attendreRetourHumain: true });
    partie.rejoindre(banc.partie.joueur("j1").appareilId as string);
    partie.rejoindre(banc.partie.joueur("j2").appareilId as string);
    expect(partie.s.capitaineId).toBe("j2");
    avancerJusqua(banc, () => banc.partie.s.tour >= 2);
    expect(banc.partie.s.capitaineId).toBe("j2");
  });

  it("le nouveau Capitaine absent une minute : le premier arrivé le remplace, puis lui rend son rang", () => {
    const banc = auTourDe();
    banc.partie.donnerCapitaine("j1", "j3");
    banc.partie.deconnecter("j3");
    expect(banc.partie.s.capitaineId).toBe("j3");
    banc.horloge.avancer(GRACE_MS + 1000);
    expect(banc.partie.s.capitaineId).toBe("j1");
    banc.partie.rejoindre(banc.partie.joueur("j3").appareilId as string);
    expect(banc.partie.s.capitaineId).toBe("j3");
    expect(messages(banc)).toContain("Joueur3 redevient Capitaine.");
  });

  it("le nouveau Capitaine quitte la partie : le rang revient au premier arrivé", () => {
    const banc = auTourDe();
    banc.partie.donnerCapitaine("j1", "j3");
    banc.partie.quitter("j3");
    expect(banc.partie.s.capitaineId).toBe("j1");
    expect(messages(banc)).toContain("Joueur1 devient Capitaine.");
  });

  it("se fait aussi pendant une pause, et la pause passe au nouveau Capitaine", () => {
    const banc = auTourDe();
    basculerPause(banc.partie, "j1", true);
    banc.partie.donnerCapitaine("j1", "j2");
    expect(() => basculerPause(banc.partie, "j1", false)).toThrowError(/Capitaine/);
    basculerPause(banc.partie, "j2", false);
    expect(banc.partie.enPause).toBe(false);
  });

  it("refuse un bot, un absent, soi-même, un inconnu, et qui n’est pas Capitaine", () => {
    const banc = creerBanc({ humains: 3, bots: 1 });
    const bot = banc.partie.s.joueurs.find((j) => j.estBot)!;
    expect(() => banc.partie.donnerCapitaine("j1", bot.id)).toThrowError(/bot/);
    expect(() => banc.partie.donnerCapitaine("j1", "j1")).toThrowError(/déjà/);
    expect(() => banc.partie.donnerCapitaine("j1", "j99")).toThrowError();
    expect(() => banc.partie.donnerCapitaine("j2", "j3")).toThrowError(/Capitaine/);
    banc.partie.deconnecter("j2");
    expect(() => banc.partie.donnerCapitaine("j1", "j2")).toThrowError(/connecté/);
    expect(banc.partie.s.capitaineId).toBe("j1");
  });
});
