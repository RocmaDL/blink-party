// Des parties entières, du lancement au podium : le vrai moteur, une horloge simulée, et les faux téléphones du simulateur
// (outils/simulateur). Le contrôle ne regarde que ce que reçoivent les clients et note tout ce qui n’est pas normal : pièces
// négatives ou inexpliquées, partie figée, classement faux, nouveauté répétée, case fermée qui agit… Aucune anomalie n’est
// permise. Le détail des règles vérifiées est dans outils/simulateur/src/controle.ts.
import { describe, expect, it } from "vitest";
import { Controle } from "../../../outils/simulateur/src/controle.js";
import { jouerPartieRapide, type OptionsPartieRapide } from "../../../outils/simulateur/src/partie-rapide.js";
import { creerBanc, toutOuvert } from "./aides.js";

/** Une partie prend 2 à 8 s ; la machine peut être chargée. */
const DELAI_MS = 120_000;

/** Les anomalies en clair : c’est ce que l’essai affiche quand il échoue. */
function anomaliesDe(o: OptionsPartieRapide): string[] {
  const r = jouerPartieRapide(o);
  expect(r.terminee).toBe(true);
  expect(r.parTour).toHaveLength(r.toursTotal);
  expect(r.miniJeux).toHaveLength(r.toursTotal);
  return r.anomalies.map((a) => `${a.a} ${a.type} : ${a.detail} (tour ${a.etat?.tour}, ${a.etat?.phase} ${a.etat?.etape ?? a.etat?.sousPhase ?? ""})`);
}

describe("parties entières, sans anomalie", () => {
  const parties = ([60, 90] as const).flatMap((dureeMinutes) => [3, 4, 5, 6, 8].flatMap((joueurs) => [1, 2].map((n) => ({ joueurs, dureeMinutes, graine: dureeMinutes * 100 + joueurs * 10 + n }))));

  it.each(parties)("$joueurs joueurs, $dureeMinutes minutes, graine $graine", (o) => {
    expect(anomaliesDe(o)).toEqual([]);
  }, DELAI_MS);

  it("120 minutes à huit", () => {
    expect(anomaliesDe({ joueurs: 8, dureeMinutes: 120, graine: 12_081 })).toEqual([]);
  }, DELAI_MS);
});

describe("parties entières, dans de mauvaises conditions", () => {
  const cas: (OptionsPartieRapide & { nom: string })[] = [
    { nom: "téléphones coupés et joueurs endormis", graine: 71, joueurs: 5, coupures: 12, endormis: 8 },
    { nom: "aucune télé", graine: 72, joueurs: 4, tele: "absente", coupures: 6 },
    { nom: "une télé qui répond vite", graine: 73, joueurs: 6, tele: "rapide", endormis: 4 },
    { nom: "une télé qui ne répond jamais", graine: 74, joueurs: 3, tele: "muette", coupures: 4 },
    { nom: "des bots à table, écrans passés d’un commun accord", graine: 75, joueurs: 8, bots: 4, tele: "rapide", caractere: { film: "passer", entrainement: "passer" } },
    { nom: "personne ne parie", graine: 76, joueurs: 4, caractere: { paris: false } },
  ];

  it.each(cas)("$nom", ({ nom: _, ...o }) => {
    expect(anomaliesDe({ dureeMinutes: 60, ...o })).toEqual([]);
  }, DELAI_MS);

  it("un joueur qui dort est passé par le Capitaine : personne n’est attendu plus de 45 s", () => {
    const r = jouerPartieRapide({ graine: 77, joueurs: 4, dureeMinutes: 60, endormis: 15 });
    expect(r.anomalies.filter((a) => a.type === "attente_trop_longue")).toEqual([]);
    expect(r.dureeMs).toBeLessThan(90 * 60_000);
  }, DELAI_MS);
});

describe("le contrôle voit bien les anomalies", () => {
  /** Un contrôle qui suit une partie arrêtée au premier choix du premier joueur, et l’état qu’il vient de recevoir. */
  function preparer() {
    const { partie, horloge } = creerBanc({ humains: 3, partie: { reglages: toutOuvert() } });
    const controle = new Controle();
    const suivre = (): void => controle.recevoirEtat(structuredClone(partie.etatPublic()), horloge.maintenant());
    partie.ecouteur = { etat: suivre, evenements: (l) => controle.recevoirEvenements(l, horloge.maintenant()), prive: (_, p) => controle.recevoirPrive(p, horloge.maintenant()) };
    partie.lancer(partie.s.capitaineId as string);
    for (let i = 0; i < 600 && partie.s.etape !== "choix"; i++) {
      for (const j of partie.s.joueurs) if (partie.etatPrive(j.id)?.actionAttendue?.type === "de_ordre") partie.agir(j.id, { type: "lancer_de" });
      horloge.avancer(500);
    }
    controle.battement(horloge.maintenant());
    expect(partie.s.etape).toBe("choix");
    expect(controle.anomalies).toEqual([]);
    const etat = structuredClone(partie.etatPublic());
    etat.version += 1;
    return { controle, etat, maintenant: horloge.maintenant(), tour: etat.tour, moi: etat.joueurs[0]! };
  }
  const types = (c: Controle): string[] => [...new Set(c.anomalies.map((a) => a.type))];

  it("pièces négatives, et pièces que rien n’explique", () => {
    const { controle, etat, maintenant, moi } = preparer();
    moi.pieces = -2;
    controle.recevoirEtat(etat, maintenant);
    expect(types(controle)).toContain("pieces_negatives");
    controle.battement(maintenant);
    expect(types(controle)).toContain("pieces_inexpliquees");
  });

  it("partie figée : personne n’est attendu et rien ne bouge", () => {
    const { controle, etat, maintenant } = preparer();
    controle.recevoirEtat({ ...etat, attente: null }, maintenant);
    controle.battement(maintenant + 15_000);
    expect(types(controle)).not.toContain("fige");
    controle.battement(maintenant + 120_000);
    expect(types(controle)).toContain("fige");
  });

  it("joueur attendu dont le téléphone ne demande rien", () => {
    const { controle, etat, maintenant } = preparer();
    const autre = etat.joueurs.find((j) => j.id !== etat.joueurActifId)!;
    controle.recevoirEtat({ ...etat, attente: { joueurs: [autre.id], depuis: maintenant } }, maintenant);
    controle.battement(maintenant + 4000);
    expect(types(controle)).toContain("attente_sans_demande");
  });

  it("case, Blink, prix et classement incohérents", () => {
    const { controle, etat, maintenant, moi } = preparer();
    moi.position = "Z9";
    etat.plateau.caseBlink = "Z9";
    etat.plateau.prixBlink = 99;
    etat.joueurs.find((j) => j.id === etat.classement.at(-1))!.blinks = 2;
    controle.recevoirEtat(etat, maintenant);
    controle.battement(maintenant);
    expect(types(controle)).toEqual(expect.arrayContaining(["case_incoherente", "blink_mal_place", "prix_blink", "classement_faux", "blinks_incoherents"]));
  });

  it("plus de quatre Blinks : permis par les Blinks filants, jamais avant", () => {
    const trop = (phase: "tour_joueur" | "podium"): boolean => {
      const { controle, etat, maintenant, moi } = preparer();
      moi.blinks = 5;
      controle.recevoirEtat({ ...etat, phase }, maintenant);
      controle.battement(maintenant);
      return controle.anomalies.some((a) => a.type === "blinks_incoherents" && a.detail === `${moi.pseudo} a 5 Blinks`);
    };
    expect(trop("tour_joueur")).toBe(true);
    expect(trop("podium")).toBe(false);
  });

  it("nouveauté annoncée deux fois, astuce dite trois fois, deux mauvais Chaos de suite", () => {
    const { controle, maintenant, tour, moi } = preparer();
    let n = 0;
    const id = (): { id: string; tour: number } => ({ id: `x${n++}`, tour });
    const nouveaute = { type: "nouveaute", nouveaute: "paris", titre: "", resume: "", dureeMs: 1000 } as const;
    controle.recevoirEvenements([{ ...nouveaute, ...id() } as never, { ...nouveaute, ...id() } as never], maintenant);
    const notion = { type: "notion", notion: "citerne", premiere: true, dureeMs: 1000 };
    controle.recevoirEvenements([1, 2, 3].map(() => ({ ...notion, ...id() }) as never), maintenant);
    const chaos = { type: "chaos", joueurId: moi.id, evenementChaos: "impot", bon: false };
    controle.recevoirEvenements([1, 2].map(() => ({ ...chaos, ...id() }) as never), maintenant);
    expect(types(controle)).toEqual(expect.arrayContaining(["nouveaute_repetee", "astuce_repetee", "chaos_deux_mauvais"]));
  });

  it("demande inconnue et refus du serveur", () => {
    const { controle, maintenant, moi } = preparer();
    controle.demandeInconnue(moi.id, "Demande inconnue");
    controle.recevoirErreur(moi.id, { code: "pas_ton_tour", message: "Ce n’est pas ton tour." }, { type: "action", message: {} }, maintenant);
    expect(types(controle)).toEqual(["demande_inconnue", "refus"]);
  });
});
