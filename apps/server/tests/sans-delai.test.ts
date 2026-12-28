// Plus aucun délai pour une décision humaine sur le plateau (docs/superpowers/specs/2026-12-28-retours-soiree.md, §1) :
// la table attend, `attente` dit qui, un absent joue seul après 1,5 s, et le Capitaine peut passer au bout de 30 s.
import { PASSER_APRES_MS, PASSER_CAPITAINE_APRES_MS, RYTHME, type IdJoueur } from "@blink/shared";
import { describe, expect, it } from "vitest";
import { attractionOuverte } from "../src/moteur/attraction-moteur.js";
import { HorlogeSimulee } from "../src/moteur/horloge.js";
import { Partie } from "../src/moteur/partie.js";
import { diagnostiquer, mettreEnPause, preparerPassage } from "../src/moteur/secours.js";
import type { EtatMoteur } from "../src/moteur/types.js";
import { avancerJusqua, avancerJusquaEtape, avancerJusquaTour, bancPotager, creerBanc, entrerALaHalte, installer, lancerDeImpose, seulEvenement, type Banc } from "./aides.js";

const HEURE = 60 * 60_000;

interface Cas {
  nom: string;
  /** Partie arrêtée sur la question, et ceux que l’on attend. */
  ouvrir(): { banc: Banc; qui: IdJoueur[] };
  /** Vrai tant que la question est posée. */
  ouverte(p: Partie): boolean;
}

const surLePlateau = (preparer: (banc: Banc) => void, qui: IdJoueur[] = ["j1"], options?: Parameters<typeof bancPotager>[0]) => () => {
  const banc = bancPotager(options);
  preparer(banc);
  return { banc, qui };
};

const CAS: Cas[] = [
  {
    nom: "le dé d’ordre",
    ouvrir: () => {
      const banc = creerBanc({ humains: 3, partie: { botsActifs: false } });
      banc.partie.lancer(banc.capitaine);
      return { banc, qui: ["j1", "j2", "j3"] };
    },
    ouverte: (p) => p.s.phase === "ordre_passage" && p.s.ordreAttendus.length === 3,
  },
  { nom: "le dé", ouvrir: surLePlateau(() => undefined), ouverte: (p) => p.s.etape === "choix" },
  {
    nom: "la route",
    ouvrir: surLePlateau((b) => {
      installer(b, { j1: { position: "P02", pieces: 0 } });
      lancerDeImpose(b, 2);
      avancerJusquaEtape(b, "route", "j1");
    }),
    ouverte: (p) => p.s.etape === "route",
  },
  {
    nom: "le Blink",
    ouvrir: surLePlateau((b) => {
      b.partie.s.caseBlink = "P05";
      installer(b, { j1: { position: "P04", pieces: 60 } });
      lancerDeImpose(b, 1);
      avancerJusquaEtape(b, "blink", "j1");
    }),
    ouverte: (p) => p.s.etape === "blink" && !!p.s.blinkPropose,
  },
  {
    nom: "la halte",
    ouvrir: surLePlateau((b) => {
      installer(b, { j1: { position: "P06", pieces: 60 } });
      lancerDeImpose(b, 1);
      avancerJusquaEtape(b, "halte", "j1");
    }),
    ouverte: (p) => p.s.etape === "halte",
  },
  {
    nom: "la Station",
    ouvrir: surLePlateau((b) => {
      installer(b, { j1: { position: "P06", pieces: 60 } });
      lancerDeImpose(b, 1);
      entrerALaHalte(b);
      avancerJusqua(b, () => b.partie.s.station?.ouverte === true, 60_000, 50);
    }),
    ouverte: (p) => p.s.station?.ouverte === true,
  },
  {
    nom: "une attraction",
    ouvrir: surLePlateau((b) => {
      installer(b, { j1: { position: "B4a", pieces: 0 } });
      lancerDeImpose(b, 1);
      entrerALaHalte(b);
      avancerJusqua(b, () => attractionOuverte(b.partie, b.partie.joueur("j1")), 60_000, 50);
    }),
    ouverte: (p) => p.s.attraction?.ouverte === true,
  },
  {
    nom: "le duel",
    ouvrir: surLePlateau((b) => {
      installer(b, { j1: { position: "P23", pieces: 9 }, j2: { position: "P24", pieces: 9 } });
      lancerDeImpose(b, 1);
      avancerJusqua(b, () => b.partie.s.duel?.ouvert === true, 60_000, 50);
    }, ["j1", "j2"]),
    ouverte: (p) => p.s.etape === "duel" && p.s.duel?.ouvert === true,
  },
  {
    nom: "un événement à choix",
    ouvrir: surLePlateau((b) => avancerJusqua(b, () => b.partie.s.evenement?.etape === "choix", HEURE), ["j1", "j2", "j3"], {
      partie: { reglages: seulEvenement("citrouille_geante", { tour: 2 }) },
    }),
    ouverte: (p) => p.s.evenement?.etape === "choix",
  },
  {
    nom: "l’objet offert",
    ouvrir: () => {
      const banc = bancPotager();
      avancerJusqua(banc, () => banc.partie.s.phase === "recompenses" && banc.partie.etatPublic().attente !== null, HEURE, 100);
      return { banc, qui: [banc.partie.etatPublic().objetAChoisir!] };
    },
    ouverte: (p) => p.s.phase === "recompenses" && p.etatPublic().objetAChoisir !== undefined,
  },
];

describe.each(CAS)("$nom", ({ ouvrir, ouverte }) => {
  it("attend une heure sans rien décider, sans compte à rebours, et dit qui l’on attend", () => {
    const { banc, qui } = ouvrir();
    const p = banc.partie;
    expect(ouverte(p)).toBe(true);
    const attente = p.etatPublic().attente;
    expect(attente?.joueurs).toEqual(qui);
    banc.horloge.avancer(HEURE);
    expect(ouverte(p)).toBe(true);
    expect(p.etatPublic()).toMatchObject({ phaseFinA: null, attente });
  });

  it("le Capitaine passe au bout de 30 s, pas avant, et lui seul", () => {
    const { banc, qui } = ouvrir();
    const p = banc.partie;
    const autre = p.s.joueurs.find((j) => j.id !== banc.capitaine)!.id;
    const deja = banc.horloge.maintenant() - p.etatPublic().attente!.depuis;
    if (deja < PASSER_APRES_MS) expect(() => p.passerAttente(banc.capitaine)).toThrow(/Laisse-lui encore \d+ seconde/);
    banc.horloge.avancer(PASSER_APRES_MS - 1000 - deja);
    expect(() => p.passerAttente(banc.capitaine)).toThrow("Laisse-lui encore 1 seconde.");
    expect(ouverte(p)).toBe(true);
    banc.horloge.avancer(1000);
    // Un autre joueur ne le peut que si c’est le Capitaine qu’on attend, et plus tard.
    expect(() => p.passerAttente(autre)).toThrow(qui.includes(banc.capitaine) && !qui.includes(autre) ? "Laisse-lui encore 60 secondes." : /Capitaine/);
    p.passerAttente(banc.capitaine);
    expect(ouverte(p)).toBe(false);
    expect(p.etatPublic().attente?.joueurs ?? []).not.toEqual(qui);
  });

  it("un joueur parti ne retient pas la table : 1,5 s", () => {
    const { banc, qui } = ouvrir();
    const p = banc.partie;
    for (const id of qui) p.deconnecter(id);
    banc.horloge.avancer(1600);
    expect(ouverte(p)).toBe(false);
  });

  it("l’outil de dépannage : la partie n’est pas bloquée, et « suite » joue à la place de l’endormi", () => {
    const { banc } = ouvrir();
    const p = banc.partie;
    banc.horloge.avancer(HEURE);
    expect(diagnostiquer(p)).toMatchObject({ situation: "en_cours" });
    preparerPassage(p, "suite").appliquer();
    expect(ouverte(p)).toBe(false);
  });

  it("l’outil de dépannage : « rejouer » et « sauter » en sortent aussi, sans rien laisser derrière", () => {
    for (const facon of ["rejouer", "sauter"] as const) {
      const { banc } = ouvrir();
      const p = banc.partie;
      if (p.s.phase !== "tour_joueur") return; // les autres phases : secours.test.ts
      preparerPassage(p, facon).appliquer();
      expect(p.s).toMatchObject({ etape: "annonce", joueurActifId: facon === "sauter" ? "j2" : "j1" });
      expect([p.s.blinkPropose ?? null, p.s.halte ?? null, p.s.attraction ?? null]).toEqual([null, null, null]);
      expect(p.etatPublic().attente).toBeNull();
    }
  });
});

describe("les récompenses du mini-jeu", () => {
  it("le gagnant choisit tout de suite : la table garde le temps de lire les gains ; tard : 2,5 s de plus suffisent", () => {
    const { banc, qui } = CAS.find((c) => c.ouvrir().banc.partie.s.phase === "recompenses")!.ouvrir();
    const p = banc.partie;
    const { recompensesMs, objetChoisiMs } = p.durees;
    expect(recompensesMs).toBeGreaterThan(objetChoisiMs);
    p.agir(qui[0]!, { type: "choisir_objet_gratuit", objet: p.s.recompenses!.propositions[0]! });
    banc.horloge.avancer(recompensesMs - 200);
    expect(p.s.phase).toBe("recompenses");
    banc.horloge.avancer(300);
    expect(p.s.phase).not.toBe("recompenses");
  });
});

describe("attente et Capitaine", () => {
  it("personne à attendre : `attente` est vide et « passer » le dit", () => {
    const banc = bancPotager();
    lancerDeImpose(banc, 1);
    expect(banc.partie.s.etape).toBe("de");
    expect(banc.partie.etatPublic().attente).toBeNull();
    expect(() => banc.partie.passerAttente(banc.capitaine)).toThrow("On n’attend personne en ce moment.");
  });

  it("l’attente repart de zéro à chaque question", () => {
    const banc = bancPotager();
    banc.horloge.avancer(HEURE);
    installer(banc, { j1: { position: "P02", pieces: 0 } });
    lancerDeImpose(banc, 2);
    avancerJusquaEtape(banc, "route", "j1");
    expect(banc.partie.etatPublic().attente).toEqual({ joueurs: ["j1"], depuis: banc.horloge.maintenant() });
    expect(() => banc.partie.passerAttente(banc.capitaine)).toThrow(/Laisse-lui encore 30 secondes/);
  });

  it("le duel : celui qui a lancé n’est plus attendu", () => {
    const { banc } = CAS.find((c) => c.nom === "le duel")!.ouvrir();
    banc.partie.agir("j2", { type: "lancer_de" });
    expect(banc.partie.etatPublic().attente?.joueurs).toEqual(["j1"]);
  });

  it("le Capitaine s’est endormi : un autre joueur passe pour lui au bout de 90 s ; pour quelqu’un d’autre, jamais", () => {
    const banc = bancPotager();
    const p = banc.partie;
    expect(banc.capitaine).toBe("j1");
    expect(p.etatPublic().attente?.joueurs).toEqual(["j1"]);
    banc.horloge.avancer(PASSER_CAPITAINE_APRES_MS - 1000);
    expect(() => p.passerAttente("j2")).toThrow("Laisse-lui encore 1 seconde.");
    banc.horloge.avancer(1000);
    p.passerAttente("j2");
    expect(p.s.etape).not.toBe("choix");
    avancerJusquaTour(banc, "j2");
    avancerJusquaEtape(banc, "choix", "j2");
    banc.horloge.avancer(HEURE);
    expect(() => p.passerAttente("j3")).toThrow(/Capitaine/);
    expect(p.s.etape).toBe("choix");
  });

  it("en pause, le Capitaine ne passe pas", () => {
    const banc = bancPotager();
    banc.horloge.avancer(HEURE);
    mettreEnPause(banc.partie, null);
    expect(() => banc.partie.passerAttente(banc.capitaine)).toThrow(/pause/i);
  });

  it("un bot muet n’est jamais attendu plus de 20 s", () => {
    const banc = bancPotager({ partie: { botsActifs: true } });
    avancerJusquaTour(banc, "j2");
    const p = banc.partie;
    p.joueur("j2").estBot = true;
    p.bots.planifierEtape = () => undefined; // panne
    p.transaction(() => p.aller("tour_joueur"));
    avancerJusquaEtape(banc, "choix", "j2");
    banc.horloge.avancer(20_100);
    expect(p.s.etape).not.toBe("choix");
  });

  it("après un redémarrage, la question se repose et l’attente avec elle", () => {
    const banc = bancPotager();
    const etat = JSON.parse(JSON.stringify(banc.partie.instantaneArret())) as EtatMoteur;
    const horloge = new HorlogeSimulee();
    const p = Partie.restaurer({ code: "ABCD", horloge, botsActifs: false, reglages: banc.partie.reglages }, etat);
    for (let i = 1; i <= 3; i++) p.rejoindre(`appareil-${i}`);
    horloge.avancer(60_000);
    expect(p.s.etape).toBe("choix");
    expect(p.etatPublic().attente?.joueurs).toEqual(["j1"]);
  });
});

it("rythme.json n’a plus de délai pour une décision du plateau", () => {
  for (const cle of ["choix_max", "route_max", "achat_max", "attraction_max", "cueillette_max", "duel_max"]) expect(RYTHME).not.toHaveProperty(cle);
});
