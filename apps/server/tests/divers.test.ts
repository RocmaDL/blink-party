import { describe, expect, it } from "vitest";
import { Partie } from "../src/moteur/partie.js";
import { compteJuste } from "../src/mini-jeux/compte-juste.js";
import { PersistanceMemoire } from "../src/persistance/memoire.js";
import { avancerJusquaPhase, banc3, creerBanc, enregistreur } from "./aides.js";
import { HorlogeSimulee } from "../src/moteur/horloge.js";

describe("bots", () => {
  it("seul le Capitaine ajoute et retire des bots, 8 au plus", () => {
    const banc = creerBanc({ humains: 2 });
    expect(() => banc.partie.ajouterBot("j2")).toThrow(/Capitaine/);
    banc.partie.ajouterBot("j1");
    expect(banc.partie.s.joueurs.filter((j) => j.estBot)).toHaveLength(1);
    for (let i = 0; i < 5; i++) banc.partie.ajouterBot("j1");
    expect(() => banc.partie.ajouterBot("j1")).toThrow(/complète/);
    banc.partie.retirerBot("j1");
    expect(banc.partie.s.joueurs).toHaveLength(7);
  });
  it("lancer exige 3 participants", () => {
    const banc = creerBanc({ humains: 2 });
    expect(() => banc.partie.lancer("j1")).toThrow(/au moins 3/);
  });
});

describe("profil joueur", () => {
  it("refuse un pseudo de plus de 12 caractères", () => {
    const banc = creerBanc({ humains: 1 });
    const joueur = banc.partie.joueur(banc.capitaine);
    expect(() => banc.partie.definirProfil(joueur.id, {
      pseudo: "ABCDEFGHIJKLM",
      astre: joueur.astre,
      couleur: joueur.couleur,
    })).toThrow(/12 caractères au plus/);
  });
});

describe("Compte juste", () => {
  it("classe le plus proche en premier, départage par la rapidité, absents derniers", () => {
    const vues: unknown[] = [];
    const h = new HorlogeSimulee();
    const joueurs = ["a", "b", "c"].map((id) => ({ id, pseudo: id, avatar: "anneau", couleur: "tomate", connecte: true }));
    const inst = compteJuste.creer({
      joueurs, classementActuel: [], nombreJoueurs: 3, graine: 5, reglages: { sonTele: true }, langue: "fr", numeroTour: 1, toursTotal: 5, dejaJoue: false,
      horloge: { maintenant: () => h.maintenant(), apres: () => undefined },
      tele: { afficher: (v) => vues.push(v) }, telephone: () => ({ afficher: (v) => vues.push(v) }),
      signaler: { introTerminee: () => undefined, jeuTermine: () => undefined },
    });
    inst.demarrerIntro(); inst.demarrerJeu();
    expect(inst.recevoir("a", { valeur: "x" })).toMatch(/entier/);
    inst.recevoir("a", { valeur: 100 });
    h.avancer(10);
    inst.recevoir("b", { valeur: 100 });
    const r = inst.terminer();
    expect(r.classement).toEqual(["a", "b", "c"]);
    expect(new Set(r.classement).size).toBe(3);
  });
});

describe("persistance et reprise", () => {
  it("une partie restaurée depuis un instantané va jusqu’au podium", () => {
    const banc = banc3({ partie: { botsActifs: true } });
    avancerJusquaPhase(banc, "mini_jeu");
    const copie = JSON.parse(JSON.stringify(banc.partie.s));
    const h = new HorlogeSimulee();
    const { ecouteur } = enregistreur();
    const p = Partie.restaurer({ code: "ABCD", horloge: h, ecouteur }, copie);
    expect(p.s.phase).toBe("mini_jeu");
    expect(p.s.joueurs.every((j) => !j.connecte)).toBe(true);
    for (let t = 0; t < 4 * 3600 * 4 && p.s.phase !== "podium"; t++) h.avancer(250);
    expect(p.s.phase).toBe("podium");
  });
  it("la mémoire enregistre profils et parties", async () => {
    const m = new PersistanceMemoire();
    await m.enregistrerProfil("x", { pseudo: "A", astre: "anneau", couleur: "tomate" });
    expect((await m.profilAppareil("x"))?.pseudo).toBe("A");
  });
});
