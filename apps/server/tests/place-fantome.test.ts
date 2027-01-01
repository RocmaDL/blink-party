// Relecture du 22/12/2026 : un téléphone qui part avant d’avoir choisi son profil garde sa place tant que personne n’en a
// besoin, puis la rend. Sans cela, le dixième joueur est refusé alors que la télé n’en montre que neuf.
import { describe, expect, it } from "vitest";
import { HorlogeSimulee } from "../src/moteur/horloge.js";
import { Partie } from "../src/moteur/partie.js";
import type { EtatMoteur } from "../src/moteur/types.js";

/** Un lobby dont on garde le dernier état envoyé à la base. */
function lobby(): { partie: Partie; h: HorlogeSimulee; base: () => EtatMoteur; entrer: (appareil: string) => string; embarquer: (appareil: string) => string } {
  const h = new HorlogeSimulee();
  let enBase = "";
  const partie = new Partie({ code: "ABCD", horloge: h, graine: 1, ecouteur: { instantane: (e) => void (enBase = JSON.stringify(e)) } });
  const entrer = (appareil: string): string => {
    const id = partie.rejoindre(appareil).joueurId;
    if (!id) throw new Error(`${appareil} n’a pas de place.`);
    return id;
  };
  const embarquer = (appareil: string): string => {
    const id = entrer(appareil);
    const { astre, couleur } = partie.joueur(id);
    partie.definirProfil(id, { pseudo: appareil, astre, couleur });
    return id;
  };
  return { partie, h, base: () => JSON.parse(enBase) as EtatMoteur, entrer, embarquer };
}

const appareils = (joueurs: { appareilId: string | null }[]): (string | null)[] => joueurs.map((j) => j.appareilId);

describe("place gardée par un téléphone parti avant d’avoir choisi son profil", () => {
  it("le dixième joueur entre, et l’état enregistré en base suit", () => {
    const { partie, base, entrer, embarquer } = lobby();
    embarquer("Léa");
    partie.deconnecter(entrer("fantome"));
    for (let i = 2; i <= 9; i++) embarquer(`J${i}`);
    expect(partie.etatPublic().joueurs).toHaveLength(9);

    const id = embarquer("Tom");
    expect(partie.etatPublic().joueurs.map((j) => j.id)).toContain(id);
    expect(partie.s.joueurs).toHaveLength(10);
    expect(appareils(base().joueurs)).toEqual(appareils(partie.s.joueurs));
    expect(appareils(base().joueurs)).not.toContain("fantome");
    expect(new Set(partie.s.joueurs.map((j) => j.astre)).size).toBe(10);
    expect(() => partie.rejoindre("onzième")).toThrow(/complète/);
  });

  it("le Capitaine peut ajouter un bot à cette place, et l’état enregistré en base suit", () => {
    const { partie, base, entrer, embarquer } = lobby();
    const capitaine = embarquer("Léa");
    partie.deconnecter(entrer("fantome"));
    for (let i = 0; i < 9; i++) partie.ajouterBot(capitaine);
    expect(partie.etatPublic().joueurs).toHaveLength(10);
    expect(appareils(base().joueurs)).not.toContain("fantome");
    expect(base().joueurs).toHaveLength(10);
    expect(() => partie.ajouterBot(capitaine)).toThrow(/complète/);
  });

  it("qui revient après une coupure garde sa place si personne ne l’a prise, sans doublon", () => {
    const { partie, h, entrer, embarquer } = lobby();
    embarquer("Léa");
    const avant = entrer("Tom");
    partie.deconnecter(avant);
    h.avancer(5 * 60_000);
    embarquer("Zoé");
    expect(partie.rejoindre("Tom")).toEqual({ joueurId: avant, spectateur: false, nouveau: false });
    expect(appareils(partie.s.joueurs).filter((a) => a === "Tom")).toHaveLength(1);
  });

  it("si sa place a été donnée, il en retrouve une dès qu’il en reste, sans doublon", () => {
    const { partie, entrer, embarquer } = lobby();
    const capitaine = embarquer("Léa");
    partie.deconnecter(entrer("Tom"));
    for (let i = 2; i <= 10; i++) embarquer(`J${i}`);
    expect(() => partie.rejoindre("Tom")).toThrow(/complète/);
    partie.retirerJoueur(capitaine, partie.s.joueurs.at(-1)?.id ?? "");
    expect(partie.rejoindre("Tom")).toMatchObject({ spectateur: false, nouveau: true });
    expect(appareils(partie.s.joueurs).filter((a) => a === "Tom")).toHaveLength(1);
    expect(new Set(partie.s.joueurs.map((j) => j.id)).size).toBe(10);
  });

  it("ne retire ni un téléphone encore là, ni un joueur embarqué parti un moment", () => {
    const { partie, entrer, embarquer } = lobby();
    embarquer("Léa");
    entrer("choisit encore");
    partie.deconnecter(embarquer("Zoé"));
    for (let i = 4; i <= 10; i++) embarquer(`J${i}`);
    expect(() => partie.rejoindre("onzième")).toThrow(/complète/);
    expect(partie.s.joueurs).toHaveLength(10);
  });

  it("le Capitaine parti garde sa place ; un joueur connecté prend le relais après le délai de grâce", () => {
    const { partie, h, entrer, embarquer } = lobby();
    const capitaine = embarquer("Léa");
    const second = embarquer("Zoé");
    partie.deconnecter(entrer("fantome"));
    for (let i = 4; i <= 10; i++) embarquer(`J${i}`);
    partie.deconnecter(capitaine);
    embarquer("Tom");
    expect(partie.s.joueurs.map((j) => j.id)).toContain(capitaine);
    expect(partie.s.capitaineId).toBe(capitaine);
    h.avancer(61_000);
    expect(partie.s.capitaineId).toBe(second);
    partie.rejoindre("Léa");
    expect(partie.s.capitaineId).toBe(capitaine);
  });

  it("le premier arrivé, parti sans profil, ne laisse pas la table sans Capitaine", () => {
    const { partie, entrer, embarquer } = lobby();
    partie.deconnecter(entrer("premier"));
    const capitaine = embarquer("Léa");
    for (let i = 2; i <= 10; i++) embarquer(`J${i}`);
    expect(partie.s.capitaineId).toBe(capitaine);
    expect(appareils(partie.s.joueurs)).not.toContain("premier");
  });
});
