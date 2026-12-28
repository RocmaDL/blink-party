// Synchronisation avec la télé (chantier B3) : attente de `tele:fini`, délai de secours, absence de télé.
import { dureeMs } from "@blink/shared";
import { describe, expect, it } from "vitest";
import { presenterNotion } from "../src/moteur/notions.js";
import { avancerJusquaEtape, avancerJusquaTour, banc3, evenementsDe, installer, lancerDeImpose, type Banc } from "./aides.js";

/** Banc au choix de j1, avec une télé connectée. */
function bancAvecTele(): Banc {
  const banc = banc3();
  banc.partie.teleArrivee();
  return banc;
}

/** Durée prévue du lancer et marge de secours (ms), lues dans `rythme.json`. */
const PREVUE = dureeMs("de");
const SECOURS = dureeMs("secours_marge");

function idsEvenements(banc: Banc, type: "de" | "pas"): string[] {
  return evenementsDe(banc, type).map((e) => e.id);
}

describe("marge de secours", () => {
  // La télé joue plus longtemps que prévu quand un effet a une cause à montrer : le secours ne doit pas couper.
  it("couvre le lot le plus long d’une case : événement Chaos lu, puis transfert de pièces lu", () => {
    const pause = dureeMs("pause_action");
    const phraseTransfert = 1000 + 9 * 350; // « Taxe du premier : Maximilienne donne 4 pièces à Marie-Hélène. »
    // L’alerte du Chaos s’ajoute au temps prévu de la case (`entrerCase`).
    expect(dureeMs("chaos") + pause + phraseTransfert + pause).toBeLessThan(dureeMs("effet_case") + dureeMs("chaos") + SECOURS);
  });

  it("couvre l’achat du Blink puis son envol", () => {
    const pause = dureeMs("pause_action");
    expect(dureeMs("achat_blink") + pause + dureeMs("blink_deplace") + pause).toBeLessThan(dureeMs("effet_case") + SECOURS);
  });
});

describe("la télé finit avant que le serveur ne l’attende", () => {
  /** j1 joue son Bouclier avant son dé : renvoie les événements que la télé doit montrer. */
  function objetAvantLeDe(banc: Banc): string[] {
    installer(banc, { j1: { inventaire: ["bouclier"] } });
    const avant = banc.partie.s.compteurEvenements;
    banc.partie.agir("j1", { type: "utiliser_objet", objet: "bouclier" });
    return banc.partie.idsDepuis(avant);
  }

  it("un objet déjà joué à la télé pendant le choix ne retarde plus le dé", () => {
    const banc = bancAvecTele();
    const objets = objetAvantLeDe(banc);
    expect(objets.length).toBeGreaterThan(0);
    banc.horloge.avancer(dureeMs("effet_case"));
    banc.partie.teleFini(objets); // aucune attente n’est ouverte
    banc.horloge.avancer(60_000);
    banc.partie.agir("j1", { type: "lancer_de" });
    expect(banc.partie.attenteTele?.ids).toEqual(idsEvenements(banc, "de"));
    banc.partie.teleFini(idsEvenements(banc, "de"));
    expect(banc.partie.s.etape).not.toBe("de");
  });

  it("télé muette : le secours ne recompte pas l’objet joué il y a longtemps", () => {
    const banc = bancAvecTele();
    objetAvantLeDe(banc);
    banc.horloge.avancer(60_000);
    banc.partie.agir("j1", { type: "lancer_de" });
    banc.horloge.avancer(PREVUE + SECOURS + 100);
    expect(banc.partie.s.etape).not.toBe("de");
  });

  it("un objet que la télé joue encore retient le dé : elle doit finir les deux", () => {
    const banc = bancAvecTele();
    const objets = objetAvantLeDe(banc);
    banc.partie.agir("j1", { type: "lancer_de" });
    banc.partie.teleFini(idsEvenements(banc, "de"));
    expect(banc.partie.s.etape).toBe("de");
    banc.partie.teleFini(objets);
    expect(banc.partie.s.etape).not.toBe("de");
  });

  it("sans télé : le dé attend ce qu’il reste de l’objet, pas plus", () => {
    const banc = banc3();
    const objets = objetAvantLeDe(banc);
    banc.horloge.avancer(1000);
    banc.partie.agir("j1", { type: "lancer_de" });
    banc.horloge.avancer(PREVUE + objets.length * dureeMs("effet_case") - 1100);
    expect(banc.partie.s.etape).toBe("de");
    banc.horloge.avancer(200);
    expect(banc.partie.s.etape).not.toBe("de");
  });

  it("une astuce lue avant l’attente ne se réattend pas, et la mémoire reste courte", () => {
    const banc = bancAvecTele();
    const p = banc.partie;
    p.transaction(() => presenterNotion(p, "pie"));
    p.teleFini([...(p.notionLot?.ids ?? []), ...Array.from({ length: 80 }, (_, i) => `vieux-${i}`)]);
    expect(p.finisTele).toHaveLength(50);
    p.teleFini(p.notionLot?.ids ?? []);
    p.agir("j1", { type: "lancer_de" });
    expect(p.attenteTele).toMatchObject({ ids: idsEvenements(banc, "de"), dureePrevueMs: PREVUE });
  });
});

describe("synchro avec la télé", () => {
  it("attend_fini_de_la_tele : l’étape suivante ne démarre qu’après `fini`", () => {
    const banc = bancAvecTele();
    banc.partie.agir("j1", { type: "lancer_de" });
    expect(banc.partie.s.etape).toBe("de");
    banc.horloge.avancer(PREVUE + 500); // plus que la durée prévue, moins que le secours
    expect(banc.partie.s.etape).toBe("de");
    banc.partie.teleFini(idsEvenements(banc, "de"));
    expect(banc.partie.s.etape).not.toBe("de");
    expect(["deplacement", "route"]).toContain(banc.partie.s.etape);
  });

  it("secours_si_tele_muette : passage à durée prévue + marge de secours", () => {
    const banc = bancAvecTele();
    banc.partie.agir("j1", { type: "lancer_de" });
    banc.horloge.avancer(PREVUE + SECOURS - 100);
    expect(banc.partie.s.etape).toBe("de");
    banc.horloge.avancer(200);
    expect(banc.partie.s.etape).not.toBe("de");
  });

  it("sans_tele_duree_prevue : aucune télé connectée, on suit la durée prévue", () => {
    const banc = banc3();
    expect(banc.partie.nbTeles).toBe(0);
    banc.partie.agir("j1", { type: "lancer_de" });
    banc.horloge.avancer(PREVUE - 100);
    expect(banc.partie.s.etape).toBe("de");
    banc.horloge.avancer(200);
    expect(banc.partie.s.etape).not.toBe("de");
  });

  it("sans_plateau_3d : la télé en panne ne répondra pas, on suit la durée prévue, et on l’attend de nouveau à son retour", () => {
    const banc = bancAvecTele();
    banc.partie.telePlateau(false);
    banc.partie.agir("j1", { type: "lancer_de" });
    banc.horloge.avancer(PREVUE - 100);
    expect(banc.partie.s.etape).toBe("de");
    banc.horloge.avancer(200);
    expect(banc.partie.s.etape).not.toBe("de");
    banc.partie.telePlateau(true);
    expect(banc.partie.teleRepond).toBe(true);
  });

  it("la 3D lâche pendant l’attente : le délai redescend à la durée prévue", () => {
    const banc = bancAvecTele();
    banc.partie.agir("j1", { type: "lancer_de" });
    banc.horloge.avancer(PREVUE + 500);
    expect(banc.partie.s.etape).toBe("de");
    banc.partie.telePlateau(false);
    banc.horloge.avancer(1);
    expect(banc.partie.s.etape).not.toBe("de");
  });

  it("deux télés, une seule sans 3D : on attend l’autre, même si celle en panne s’en va", () => {
    const banc = bancAvecTele();
    banc.partie.teleArrivee();
    banc.partie.telePlateau(false);
    expect(banc.partie.teleRepond).toBe(true);
    banc.partie.teleDepart(false);
    expect(banc.partie.teleRepond).toBe(true);
    banc.partie.teleDepart();
    expect(banc.partie.teleRepond).toBe(false);
  });

  it("fini_partiel_ne_suffit_pas : tous les identifiants attendus doivent être couverts", () => {
    const banc = bancAvecTele();
    installer(banc, { j1: { position: "A6" } }); // A6 → A7 → A8 → A9 : pas de fourche
    lancerDeImpose(banc, 3);
    banc.partie.teleFini(idsEvenements(banc, "de"));
    expect(banc.partie.s.etape).toBe("deplacement");
    const pas = idsEvenements(banc, "pas");
    expect(pas).toHaveLength(3);
    expect(banc.partie.s.pasRestants).toBe(0);
    banc.partie.teleFini([pas[0] as string]);
    banc.partie.teleFini([pas[1] as string]);
    banc.partie.teleFini(["e9999"]); // inconnu : ignoré
    expect(banc.partie.s.etape).toBe("deplacement");
    banc.partie.teleFini([pas[2] as string]);
    expect(banc.partie.s.etape).not.toBe("deplacement");
  });

  it("un `fini` arrivé après le secours ou pour une autre étape est sans effet", () => {
    const banc = bancAvecTele();
    banc.partie.agir("j1", { type: "lancer_de" });
    const de = idsEvenements(banc, "de");
    banc.horloge.avancer(PREVUE + SECOURS + 100);
    const etape = banc.partie.s.etape;
    banc.partie.teleFini(de);
    banc.partie.teleFini([]);
    expect(banc.partie.s.etape).toBe(etape);
  });

  it("tele_rechargee_reprend : la télé qui revient retrouve l’étape en cours et la partie continue", () => {
    const banc = bancAvecTele();
    installer(banc, { j1: { position: "A6" } });
    lancerDeImpose(banc, 3);
    banc.partie.teleFini(idsEvenements(banc, "de"));
    expect(banc.partie.s.etape).toBe("deplacement");
    // La télé est rechargée : elle se déconnecte (l’attente se réduit à la durée prévue) puis revient.
    banc.partie.teleDepart();
    banc.horloge.avancer(300);
    banc.partie.teleArrivee();
    const pub = banc.partie.etatPublic();
    expect(pub).toMatchObject({ phase: "tour_joueur", joueurActifId: "j1", etape: "deplacement", pasRestants: 0 });
    expect(pub.joueurs.find((j) => j.id === "j1")?.position).toBe("A9");
    // La télé neuve ne répond pas pour les pas qu’elle n’a pas vus : le secours reprend la main, la partie continue.
    avancerJusquaTour(banc, "j2");
    expect(banc.partie.s.joueurActifId).toBe("j2");
  });

  it("une télé qui part pendant l’attente réduit le délai à la durée prévue", () => {
    const banc = bancAvecTele();
    banc.partie.agir("j1", { type: "lancer_de" });
    banc.horloge.avancer(1000);
    expect(banc.partie.s.etape).toBe("de");
    banc.partie.teleDepart();
    banc.horloge.avancer(PREVUE - 1100);
    expect(banc.partie.s.etape).toBe("de");
    banc.horloge.avancer(200);
    expect(banc.partie.s.etape).not.toBe("de");
  });

  it("le joueur suivant démarre quand la télé a fini la fin du tour précédent", () => {
    const banc = bancAvecTele();
    banc.partie.agir("j1", { type: "lancer_de" });
    // La télé répond à tout, immédiatement : le tour de j1 s’enchaîne sans délai de secours.
    for (let i = 0; i < 400 && banc.partie.s.joueurActifId === "j1"; i++) {
      const dejaVus = new Set(banc.rec.evenements.map((e) => e.id));
      banc.partie.teleFini([...dejaVus]);
      if (banc.partie.s.etape === "route") banc.partie.agir("j1", { type: "choisir_route", direction: banc.partie.joueur("j1").tour.routes[0]?.suivante ?? "" });
      if (banc.partie.s.etape === "station") banc.partie.agir("j1", { type: "station_fermer" });
      banc.horloge.avancer(10);
    }
    expect(banc.partie.s.joueurActifId).toBe("j2");
    avancerJusquaEtape(banc, "annonce", "j2");
  });
});
