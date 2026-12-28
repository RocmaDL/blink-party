// Aides de test des mini-jeux : contexte fabriqué à la main (avec une horloge simulée qui exécute vraiment les
// minuteurs) et lancement d’un mini-jeu précis par le vrai moteur (`Partie`).
import { REGISTRE_MINI_JEUX } from "../src/mini-jeux/index.js";
import { classerParScores } from "../src/mini-jeux/classement.js";
import type { ContexteMiniJeu, InstanceMiniJeu, JoueurMiniJeu, ModuleMiniJeu } from "../src/mini-jeux/contrat.js";
import { Alea } from "../src/moteur/alea.js";
import { HorlogeSimulee } from "../src/moteur/horloge.js";
import { avancerJusqua, creerBanc, jouerOrdrePassage, type Banc } from "./aides.js";

export interface OptionsContexte {
  graine?: number;
  deconnectes?: string[];
  /** Fin de jeu imposée (heure absolue) ; par défaut `null` (avant le jeu). */
  finJeuA?: number | null;
  dejaJoue?: boolean;
  /** Nombre de manches (`ctx.manches`) ; 1 par défaut, comme pendant l’entraînement. */
  manches?: number;
  entrainement?: boolean;
}

export interface ContexteTest {
  ctx: ContexteMiniJeu;
  h: HorlogeSimulee;
  vues: { cible: string; vue: unknown }[];
  signaux: { intro: number; jeu: number };
  joueurs: JoueurMiniJeu[];
  /** Modifiable : ids que `ctx.presents()` renvoie (par défaut les joueurs connectés). */
  presents: Set<string>;
  /** Fixe la fin du jeu, comme le moteur au début du jeu. */
  fixerFinJeuA(v: number | null): void;
}

export function contexteTest(n: number, options: OptionsContexte = {}): ContexteTest {
  const h = new HorlogeSimulee();
  const vues: { cible: string; vue: unknown }[] = [];
  const signaux = { intro: 0, jeu: 0 };
  const joueurs: JoueurMiniJeu[] = Array.from({ length: n }, (_, i) => ({
    id: `j${i + 1}`,
    pseudo: `Joueur${i + 1}`,
    avatar: "anneau",
    couleur: "tomate",
    connecte: !options.deconnectes?.includes(`j${i + 1}`),
  }));
  const presents = new Set(joueurs.filter((j) => j.connecte).map((j) => j.id));
  const graine = options.graine ?? 7;
  const alea = new Alea(graine);
  let finJeuA = options.finJeuA ?? null;
  const ctx: ContexteMiniJeu = {
    joueurs,
    classementActuel: [],
    nombreJoueurs: n,
    graine,
    reglages: { sonTele: true },
    langue: "fr",
    numeroTour: 1,
    toursTotal: 5,
    dejaJoue: options.dejaJoue ?? false,
    manches: options.entrainement ? 1 : (options.manches ?? 1),
    entrainement: options.entrainement ?? false,
    horloge: { maintenant: () => h.maintenant(), apres: (ms, rappel) => h.apres(ms, rappel) },
    alea: { suivant: () => alea.suivant(), entier: (a, b) => alea.entier(a, b), choisir: (l) => alea.choisir(l) },
    finJeuA: () => finJeuA,
    presents: () => presents,
    classer: (scores, departage) => classerParScores(joueurs.map((j) => j.id), scores, departage),
    tele: { afficher: (vue) => vues.push({ cible: "tele", vue }) },
    telephone: (id) => ({ afficher: (vue) => vues.push({ cible: id, vue }) }),
    signaler: { introTerminee: () => void signaux.intro++, jeuTermine: () => void signaux.jeu++ },
  };
  return { ctx, h, vues, signaux, joueurs, presents, fixerFinJeuA: (v) => void (finJeuA = v) };
}

/** Crée l’instance dans un contexte de test, sans le moteur. */
export function instanceTest(module: ModuleMiniJeu, n: number, options: OptionsContexte = {}): ContexteTest & { inst: InstanceMiniJeu } {
  const c = contexteTest(n, options);
  return { ...c, inst: module.creer(c.ctx) };
}

/**
 * Banc de moteur forcé sur un mini-jeu : `n` humains, bots inactifs, graine donnée. Le mini-jeu est imposé par
 * `BLINK_MINI_JEU` (restauré par `fin()`). L’ordre de passage est fixé ; `avancerJusquaSousPhase` va jusqu’au jeu.
 * Sauf demande (`entrainement: true`), le film et l’entraînement comptent comme déjà vus : on va droit au vrai jeu.
 */
export function bancMiniJeu(id: string, n: number, options: { graine?: number; botsActifs?: boolean; humains?: number; entrainement?: boolean } = {}): { banc: Banc; fin: () => void } {
  if (!REGISTRE_MINI_JEUX.has(id)) throw new Error(`Mini-jeu inconnu : ${id}`);
  const avant = process.env["BLINK_MINI_JEU"];
  process.env["BLINK_MINI_JEU"] = id;
  const fin = () => {
    if (avant === undefined) delete process.env["BLINK_MINI_JEU"];
    else process.env["BLINK_MINI_JEU"] = avant;
  };
  try {
    const humains = options.humains ?? n;
    const banc = creerBanc({ humains, bots: n - humains, graine: options.graine ?? 99, partie: { botsActifs: options.botsActifs ?? false } });
    banc.partie.lancer(banc.capitaine);
    if (!options.entrainement) banc.partie.s.presentationsVues = [id, `entrainement:${id}`];
    jouerOrdrePassage(banc);
    return { banc, fin };
  } catch (e) {
    fin();
    throw e;
  }
}

/** Avance jusqu’à une sous-phase du mini-jeu en cours. */
export function avancerJusquaSousPhase(banc: Banc, sousPhase: "intro" | "entrainement" | "jeu" | "resultats"): void {
  avancerJusqua(banc, () => banc.partie.s.phase === "mini_jeu" && banc.partie.s.sousPhase === sousPhase, 6 * 3600_000, 50);
}
