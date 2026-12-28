// Films de présentation : votes « Passer », film fini ou absent, délai de secours, pause, redémarrage. La partie n’attend
// jamais personne, et chaque film passe une seule fois.
import { describe, expect, it } from "vitest";
import { PRESENTATIONS, type EtatPublic } from "@blink/shared";
import { HorlogeSimulee } from "../src/moteur/horloge.js";
import { Partie } from "../src/moteur/partie.js";
import { clePresentation, jouerPresentation, lectureResumeMs, MARGE_FILM_MS } from "../src/moteur/presentation-moteur.js";
import { mettreEnPause, reprendre } from "../src/moteur/secours.js";
import type { EtatMoteur } from "../src/moteur/types.js";
import { creerBanc, type Banc } from "./aides.js";

const INTRO = PRESENTATIONS["intro"]!;
const CLE = clePresentation("intro");

function etatPublic(banc: Banc): EtatPublic {
  const e = banc.rec.etats.at(-1);
  if (!e) throw new Error("aucun état public diffusé");
  return e;
}

/** Partie lancée, le film « Le but du jeu » en cours. */
function bancFilm(options: { humains?: number; bots?: number; tele?: boolean } = {}): Banc {
  const banc = creerBanc({ humains: options.humains ?? 3, bots: options.bots ?? 0, introduction: true, partie: { botsActifs: false } });
  if (options.tele !== false) banc.partie.teleArrivee();
  banc.partie.lancer(banc.capitaine);
  return banc;
}

const enFilm = (banc: Banc): boolean => banc.partie.s.phase === "introduction" && !!banc.partie.s.presentation;

describe("le film en cours, dans l’état public", () => {
  it("porte le titre, le résumé, la fin de secours et les votes", () => {
    const banc = bancFilm();
    expect(etatPublic(banc).presentation).toEqual({
      id: "intro",
      titre: INTRO.titre,
      resume: INTRO.resume,
      finA: banc.horloge.maintenant() + INTRO.dureeMs + MARGE_FILM_MS,
      cle: CLE,
      passes: [],
      attendus: 3,
    });
  });

  it("tous les films du catalogue ont un titre, un résumé et une durée", () => {
    for (const [id, film] of Object.entries(PRESENTATIONS)) {
      expect(film.titre, id).not.toBe("");
      expect(film.resume, id).not.toBe("");
      expect(film.dureeMs, id).toBeGreaterThan(5000);
    }
  });
});

describe("« Passer »", () => {
  it("le film s’arrête quand tous les humains connectés l’ont demandé, pas avant", () => {
    const banc = bancFilm({ bots: 2 });
    banc.partie.passer("j1", CLE);
    banc.partie.passer("j1", CLE); // un second appui ne compte pas double
    banc.partie.passer("j2", CLE);
    expect(etatPublic(banc).presentation).toMatchObject({ passes: ["j1", "j2"], attendus: 3 });
    banc.partie.passer("j3", CLE);
    expect(banc.partie.s.phase).toBe("ordre_passage");
    expect(etatPublic(banc).presentation).toBeNull();
  });

  it("un départ recompte les votes, un retour aussi", () => {
    const banc = bancFilm();
    banc.partie.deconnecter("j3");
    expect(etatPublic(banc).presentation?.attendus).toBe(2);
    banc.partie.rejoindre("appareil-3");
    expect(etatPublic(banc).presentation?.attendus).toBe(3);
    banc.partie.passer("j1", CLE);
    banc.partie.passer("j2", CLE);
    expect(enFilm(banc)).toBe(true);
    banc.partie.deconnecter("j3");
    expect(banc.partie.s.phase).toBe("ordre_passage");
  });

  it("un joueur qui quitte pour de bon ne retient plus le film", () => {
    const banc = bancFilm();
    banc.partie.passer("j1", CLE);
    banc.partie.passer("j2", CLE);
    banc.partie.quitter("j3");
    expect(banc.partie.s.phase).toBe("ordre_passage");
  });

  it("un vote pour un autre écran, ou arrivé trop tard, est ignoré sans erreur", () => {
    const banc = bancFilm();
    banc.partie.passer("j1", clePresentation("objets"));
    expect(banc.partie.s.presentation?.passes).toEqual([]);
    for (const id of ["j1", "j2", "j3"]) banc.partie.passer(id, CLE);
    expect(() => banc.partie.passer("j2", CLE)).not.toThrow();
    expect(banc.partie.s.phase).toBe("ordre_passage");
  });

  it("si tous les téléphones se coupent, le film va à son terme : personne n’a voté", () => {
    const banc = bancFilm();
    for (const id of ["j1", "j2", "j3"]) banc.partie.deconnecter(id);
    expect(enFilm(banc)).toBe(true);
    banc.horloge.avancer(INTRO.dureeMs + MARGE_FILM_MS);
    expect(banc.partie.s.phase).toBe("ordre_passage");
  });
});

describe("la télé", () => {
  it("« finie » passe à la suite tout de suite ; un autre film que celui en cours est ignoré", () => {
    const banc = bancFilm();
    banc.horloge.avancer(5000);
    banc.partie.telePresentation("objets", "finie");
    expect(enFilm(banc)).toBe(true);
    banc.partie.telePresentation("intro", "finie");
    expect(banc.partie.s.phase).toBe("ordre_passage");
  });

  it("sans réponse de la télé, la fin de secours tombe 3 s après la durée du film", () => {
    const banc = bancFilm();
    banc.horloge.avancer(INTRO.dureeMs + MARGE_FILM_MS - 1);
    expect(enFilm(banc)).toBe(true);
    banc.horloge.avancer(1);
    expect(banc.partie.s.phase).toBe("ordre_passage");
  });

  it("« absente » : le film dure le temps de lire son résumé, compté une seule fois", () => {
    const banc = bancFilm();
    const lecture = lectureResumeMs(INTRO.resume);
    expect(lecture).toBeLessThan(INTRO.dureeMs);
    banc.horloge.avancer(500);
    banc.partie.telePresentation("intro", "absente");
    expect(etatPublic(banc).presentation?.finA).toBe(banc.horloge.maintenant() + lecture);
    banc.horloge.avancer(lecture - 100);
    banc.partie.telePresentation("intro", "absente"); // une seconde télé, ou un doublon : le délai ne repart pas
    expect(enFilm(banc)).toBe(true);
    banc.horloge.avancer(100);
    expect(banc.partie.s.phase).toBe("ordre_passage");
  });

  it("temps de lecture : 2 s + 0,35 s par mot, 12 s au plus", () => {
    expect(lectureResumeMs("un deux trois quatre")).toBe(3400);
    expect(lectureResumeMs("")).toBe(2000);
    expect(lectureResumeMs(Array.from({ length: 60 }, () => "mot").join(" "))).toBe(12_000);
  });

  it("sans télé, le film devient le temps de lire ; une télé qui arrive le joue en entier", () => {
    const seul = bancFilm({ tele: false });
    seul.horloge.avancer(lectureResumeMs(INTRO.resume));
    expect(seul.partie.s.phase).toBe("ordre_passage");

    const banc = bancFilm({ tele: false });
    banc.horloge.avancer(2000);
    banc.partie.teleArrivee();
    expect(etatPublic(banc).presentation?.finA).toBe(banc.horloge.maintenant() + INTRO.dureeMs + MARGE_FILM_MS);
    banc.horloge.avancer(INTRO.dureeMs);
    expect(enFilm(banc)).toBe(true);
  });
});

describe("pause et redémarrage", () => {
  it("la pause arrête le film et refuse les votes ; il finit ensuite à l’heure", () => {
    const banc = bancFilm();
    banc.horloge.avancer(5000);
    mettreEnPause(banc.partie, null);
    banc.horloge.avancer(10 * 60_000);
    expect(enFilm(banc)).toBe(true);
    expect(() => banc.partie.passer("j1", CLE)).toThrow(/pause/);
    reprendre(banc.partie);
    banc.horloge.avancer(INTRO.dureeMs + MARGE_FILM_MS - 5000 - 100);
    expect(enFilm(banc)).toBe(true);
    banc.horloge.avancer(200);
    expect(banc.partie.s.phase).toBe("ordre_passage");
  });

  it("« finie » reçue pendant la pause compte à la reprise ; un départ aussi", () => {
    const banc = bancFilm();
    mettreEnPause(banc.partie, null);
    banc.partie.telePresentation("intro", "finie");
    expect(enFilm(banc)).toBe(true);
    reprendre(banc.partie);
    expect(banc.partie.s.phase).toBe("ordre_passage");

    const autre = bancFilm();
    autre.partie.passer("j1", CLE);
    autre.partie.passer("j2", CLE);
    mettreEnPause(autre.partie, null);
    autre.partie.deconnecter("j3");
    expect(enFilm(autre)).toBe(true);
    reprendre(autre.partie);
    expect(autre.partie.s.phase).toBe("ordre_passage");
  });

  it("un redémarrage pendant le film le relance au retour d’un joueur ; après le film, il n’est pas rejoué", () => {
    const banc = bancFilm();
    banc.horloge.avancer(3000);
    const pendant = JSON.parse(JSON.stringify(banc.partie.instantaneArret())) as EtatMoteur;
    const h = new HorlogeSimulee();
    // Comme la salle au démarrage du serveur : la phase n’est rejouée que quand quelqu’un revient.
    const reprise = Partie.restaurer({ code: "ABCD", horloge: h }, pendant, { attendreRetourHumain: true });
    reprise.teleArrivee();
    h.avancer(120_000);
    expect(reprise.s.phase).toBe("introduction");
    reprise.rejoindre("appareil-1");
    expect(reprise.s.presentation).toMatchObject({ id: "intro", passes: [] });
    reprise.passer("j1", CLE);
    expect(reprise.s.phase).toBe("ordre_passage");

    const apres = Partie.restaurer({ code: "ABCD", horloge: new HorlogeSimulee() }, JSON.parse(JSON.stringify(reprise.instantaneArret())) as EtatMoteur);
    let suite = false;
    apres.teleArrivee();
    apres.transaction(() => jouerPresentation(apres, "intro", () => void (suite = true)));
    expect(suite).toBe(true);
    expect(apres.s.presentation).toBeNull();
  });
});

describe("jouerPresentation, pour les autres modules", () => {
  /** Partie sortie de l’introduction, sans minuteur en cours. */
  function bancLibre(options: Parameters<typeof bancFilm>[0] = {}): Banc {
    const banc = bancFilm(options);
    banc.partie.introPasser(banc.capitaine);
    banc.partie.annulerMinuteurs();
    return banc;
  }

  it("joue le film puis appelle la suite, une seule fois ; le même film n’est jamais rejoué", () => {
    const banc = bancLibre();
    let suites = 0;
    banc.partie.transaction(() => jouerPresentation(banc.partie, "objets", () => void suites++));
    expect(etatPublic(banc).presentation?.id).toBe("objets");
    expect(suites).toBe(0);
    for (const id of ["j1", "j2", "j3"]) banc.partie.passer(id, clePresentation("objets"));
    banc.partie.telePresentation("objets", "finie");
    banc.horloge.avancer(60_000);
    expect(suites).toBe(1);
    banc.partie.transaction(() => jouerPresentation(banc.partie, "objets", () => void suites++));
    expect(suites).toBe(2);
    expect(banc.partie.s.presentation).toBeNull();
  });

  it("appelle la suite tout de suite si le film est inconnu, ou s’il n’y a personne pour le voir", () => {
    const banc = bancLibre({ tele: false });
    let suites = 0;
    banc.partie.transaction(() => jouerPresentation(banc.partie, "nexiste-pas", () => void suites++));
    expect(suites).toBe(1);
    for (const id of ["j1", "j2", "j3"]) banc.partie.deconnecter(id);
    banc.partie.transaction(() => jouerPresentation(banc.partie, "objets", () => void suites++));
    expect(suites).toBe(2);
    expect(banc.partie.s.presentation).toBeNull();
  });

  it("un changement de phase abandonne le film sans jouer la suite", () => {
    const banc = bancLibre();
    let suites = 0;
    banc.partie.transaction(() => jouerPresentation(banc.partie, "objets", () => void suites++));
    banc.partie.transaction(() => banc.partie.annulerMinuteurs());
    banc.horloge.avancer(120_000);
    expect(suites).toBe(0);
    expect(banc.partie.s.presentation).toBeNull();
  });
});
