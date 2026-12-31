// Quelle réplique dire, et quand : tout ce qui se décide sans navigateur (essais : voix.test.ts). Le son lui-même est dans voix.ts.

import { dureeVoixMs, VOIX, type Evenement } from "@blink/shared";

// ---------- Une réplique à la fois ----------

export interface OptionsVoix {
  /** Coupe la réplique en cours et vide la file : ce qui se passe maintenant compte plus que le reste. */
  urgente?: boolean;
}

export interface LecteurVoix<Son> {
  /** Faux : son coupé par le Capitaine, ou navigateur qui attend un premier appui. La demande est alors perdue, pas gardée. */
  peutParler: () => boolean;
  /** `null` : pas de fichier. On ne le redemande plus. */
  charger: (id: string) => Promise<Son | null>;
  /** Joue le son, prévient à la fin, et rend de quoi l’arrêter. */
  jouer: (son: Son, fini: () => void) => () => void;
  /** Vrai de la première réplique à la fin de la dernière : la musique baisse d’un trait, sans remonter entre deux phrases. */
  surActive: (active: boolean) => void;
  maintenant: () => number;
}

export interface FileVoix {
  dire: (id: string, options?: OptionsVoix) => void;
  /** Sans préfixe : silence. Avec (« objet. ») : seulement ces répliques-là. */
  couper: (prefixe?: string) => void;
  active: () => boolean;
}

/** Deux répliques en attente au plus : au-delà, la plus ancienne ne parle déjà plus de ce que l’on voit. */
export const FILE_MAX = 2;
/** Une réplique qui a attendu plus longtemps commente le passé : on la saute. */
export const PERIMEE_MS = 8_000;

export function creerFileVoix<Son>(lecteur: LecteurVoix<Son>): FileVoix {
  const absentes = new Set<string>();
  let attente: { id: string; demandeeA: number }[] = [];
  let encours: { id: string; arreter: (() => void) | null } | null = null;
  let active = false;

  const activer = (valeur: boolean): void => {
    if (active === valeur) return;
    active = valeur;
    lecteur.surActive(valeur);
  };

  const suivante = (): void => {
    const demande = attente.shift();
    if (!demande) {
      encours = null;
      activer(false);
      return;
    }
    if (lecteur.maintenant() - demande.demandeeA > PERIMEE_MS) return suivante();
    const moi: NonNullable<typeof encours> = { id: demande.id, arreter: null };
    encours = moi;
    void lecteur.charger(demande.id).catch(() => null).then((son) => {
      if (son === null) absentes.add(demande.id);
      if (encours !== moi) return; // coupée pendant le chargement
      if (son === null || !lecteur.peutParler() || lecteur.maintenant() - demande.demandeeA > PERIMEE_MS) return suivante();
      activer(true);
      moi.arreter = lecteur.jouer(son, () => {
        if (encours === moi) suivante();
      });
    });
  };

  const arreter = (): void => {
    const arret = encours?.arreter;
    encours = null; // d’abord : la fin annoncée par l’arrêt ne doit pas lancer la suite
    arret?.();
  };

  return {
    dire(id, { urgente = false } = {}) {
      if (absentes.has(id) || !lecteur.peutParler()) return;
      if (encours?.id === id) {
        if (urgente) attente = [];
        return;
      }
      if (urgente) {
        attente = [];
        arreter();
      } else if (attente.some((a) => a.id === id)) return;
      attente.push({ id, demandeeA: lecteur.maintenant() });
      if (attente.length > FILE_MAX) attente.shift();
      if (!encours) suivante();
    },
    couper(prefixe = "") {
      attente = attente.filter((a) => !a.id.startsWith(prefixe));
      if (!encours?.id.startsWith(prefixe)) return;
      arreter();
      suivante();
    },
    active: () => active,
  };
}

// ---------- Ce que raconte un événement du plateau ----------

/** Les répliques d’un événement, dans l’ordre ; aucune pour la plupart. À dire quand l’événement se joue, pas quand il arrive. */
export function voixDeLEvenement(e: Evenement): string[] {
  switch (e.type) {
    case "nouveaute":
      return [`nouveaute.${e.nouveaute}`];
    case "notion":
      // La case Chaos le dit elle-même, quand le pion s’y pose : sans ça, on l’entendrait deux fois de suite.
      if (e.notion === "chaos") return [];
      return [e.premiere ? `notion.${e.notion}` : `notion.${e.notion}.rappel`];
    case "chaos":
      // « Case Chaos. Bonne chance. » : pile ou face, rien n’annonce un malheur avant le sort.
      return ["notion.chaos", `chaos.${e.evenementChaos}`];
    default:
      return [];
  }
}

// ---------- Ce que raconte un changement d’écran ----------

/** Ce que la télé montre, réduit à ce qui fait parler la voix. */
export interface MomentVoix {
  /** Groupe d’écrans affiché, une fois les paupières rouvertes. */
  ecran: string;
  miniJeu: { id: string; numero: number; sousPhase: string } | null;
  /** Un film est à l’écran : il a sa propre voix. */
  presentation: boolean;
  /** Dessins et mèmes gardés, avec leur QR code au podium. */
  souvenirs: boolean;
  /** Le podium est joué en 3D, avec son suspense. Sinon la page montre le gagnant tout de suite. */
  finEn3D: boolean;
}

export interface Replique extends OptionsVoix {
  id: string;
  /** À dire dans tant de millisecondes, si l’écran n’a pas changé d’ici là. */
  dansMs?: number;
}

/** Podium du plateau (scene_podium.gd) : le suspense commence à 4,4 s, le gagnant se montre à 6,2 s. */
export const VICTOIRE_MS = 4_200;
/** Le gagnant a eu son moment : on parle de l’album. */
export const ALBUM_MS = 11_000;

export interface SuiviVoix {
  avant: MomentVoix | null;
  /** Numéro du dernier mini-jeu présenté par un film ou un essai : pas de rappel pour lui. */
  presente: number | null;
  /** Numéro du dernier mini-jeu essayé pour de faux : son vrai début se dit. */
  essaye: number | null;
}

export const SUIVI_VOIX: SuiviVoix = { avant: null, presente: null, essaye: null };

/** Le premier moment vu ne dit rien : une télé rechargée en pleine partie ne raconte pas ce qui est déjà passé. */
export function suivreVoix(suivi: SuiviVoix, m: MomentVoix): { suivi: SuiviVoix; repliques: Replique[] } {
  const { avant } = suivi;
  const repliques: Replique[] = [];
  const mj = m.ecran === "mini_jeu" ? m.miniJeu : null;
  const essaye = mj?.sousPhase === "entrainement" ? mj.numero : suivi.essaye;
  const presente = m.miniJeu && (m.presentation || mj?.sousPhase === "entrainement") ? m.miniJeu.numero : suivi.presente;
  const suite = { suivi: { avant: m, presente, essaye }, repliques };
  if (!avant) return suite;

  const arrive = (ecran: string) => m.ecran === ecran && avant.ecran !== ecran;
  if (arrive("clin") && !m.presentation) repliques.push({ id: "commun.mini_jeu" });
  if (mj) {
    const etape = `${mj.numero}:${mj.sousPhase}`;
    const etapeAvant = avant.ecran === "mini_jeu" && avant.miniJeu ? `${avant.miniJeu.numero}:${avant.miniJeu.sousPhase}` : null;
    if (etape !== etapeAvant) {
      const rappel = `rappel.${mj.id}`;
      if (mj.sousPhase === "intro" && presente !== mj.numero && rappel in VOIX) repliques.push({ id: rappel }); // un jeu récent peut ne pas l’avoir
      if (mj.sousPhase === "entrainement") repliques.push({ id: "commun.entrainement", urgente: true });
      if (mj.sousPhase === "jeu" && essaye === mj.numero) repliques.push({ id: "commun.cette_fois", urgente: true });
      if (mj.sousPhase === "resultats") repliques.push({ id: "commun.resultats" });
    }
  }
  if (arrive("filants")) repliques.push({ id: "commun.filants" });
  if (arrive("podium")) {
    repliques.push({ id: "commun.podium", dansMs: m.finEn3D ? VICTOIRE_MS : 0 });
    if (m.souvenirs) repliques.push({ id: "commun.souvenirs", dansMs: ALBUM_MS });
  }
  return suite;
}

// ---------- Ce que raconte un mini-jeu ----------

/**
 * Les répliques d’un mini-jeu (`voix` dans le registre) : fonction pure, appelée à chaque nouvelle vue de la télé, que la scène
 * soit dessinée par la page ou par le plateau 3D.
 * - `avant` : la vue précédente, `null` à la première vue reçue (télé rechargée comprise) et à la première du vrai jeu après
 *   l’entraînement.
 * - Une liste vide ne change rien. Une liste non vide efface d’abord les répliques de ce jeu encore programmées (`dansMs`),
 *   puis programme les siennes : « Plus que quelques secondes ! », prévue à 50 s, se tait si tout le monde a répondu avant.
 * - Tout ce qui est programmé s’efface aussi au changement de mini-jeu ou de sous-phase, et en pause.
 */
export type VoixDuJeu = (vue: unknown, avant: unknown) => Replique[];

export interface MomentMiniJeu {
  id: string;
  numero: number;
  sousPhase: string;
  /** Dernière vue de la télé, `null` avant la première. */
  vue: unknown;
  voix: VoixDuJeu | undefined;
  /** Pause, ou film en cours : le jeu se tait, et ce qu’il avait programmé s’efface. */
  silence: boolean;
}

export interface SuiviMiniJeu {
  /** À chaque changement ; `null` : pas de mini-jeu à l’écran. */
  suivre: (m: MomentMiniJeu | null) => void;
  arreter: () => void;
}

/** Le serveur envoie la vue juste avant l’état qui va avec : on attend l’état, pour savoir à quelle sous-phase elle appartient. */
export const ACCORD_MS = 80;

/** `apres` : `setTimeout`, qui rend de quoi annuler. */
export function creerSuiviMiniJeu({ dire, apres }: { dire: (r: Replique) => void; apres: (ms: number, faire: () => void) => () => void }): SuiviMiniJeu {
  let courant: MomentMiniJeu | null = null;
  let vu: { partie: string; sousPhase: string } | null = null;
  let recue: unknown = null;
  let nouvelles: unknown[] = [];
  let avant: unknown = null;
  let accord: (() => void) | null = null;
  let programmees: (() => void)[] = [];

  const effacer = (): void => {
    programmees.forEach((annuler) => annuler());
    programmees = [];
  };

  const raconter = (): void => {
    accord = null;
    const m = courant;
    let vues = nouvelles;
    nouvelles = [];
    if (!m) return;
    const partie = `${m.id}:${m.numero}`;
    if (vu?.partie !== partie || vu.sousPhase !== m.sousPhase) {
      effacer();
      vues = vues.slice(-1); // les précédentes racontaient la sous-phase finie
      // Le vrai jeu repart de zéro après l’entraînement : la dernière vue de l’essai n’est pas son passé.
      if (vu?.partie !== partie || vu.sousPhase === "entrainement") avant = null;
      vu = { partie, sousPhase: m.sousPhase };
    }
    for (const vue of vues) {
      const precedente = avant;
      avant = vue;
      if (m.silence || !m.voix) continue;
      let repliques: Replique[] = [];
      try {
        repliques = m.voix(vue, precedente);
      } catch (erreur) {
        console.error(`[voix] ${m.id}`, erreur);
      }
      if (repliques.length === 0) continue;
      effacer();
      for (const r of repliques) {
        if (r.dansMs !== undefined && r.dansMs > 0) programmees.push(apres(r.dansMs, () => dire(r)));
        else dire(r);
      }
    }
  };

  return {
    suivre(m) {
      courant = m;
      if (!m) {
        effacer();
        vu = null;
        recue = null;
        avant = null;
        nouvelles = [];
        return;
      }
      if (m.silence) effacer();
      if (m.vue !== null && m.vue !== undefined && m.vue !== recue) {
        recue = m.vue;
        nouvelles.push(m.vue);
      }
      accord ??= apres(ACCORD_MS, raconter);
    },
    arreter() {
      effacer();
      accord?.();
      accord = null;
    },
  };
}

// ---------- Ce qu’on garde sous la main ----------

/** Répliques à charger d’avance, les plus pressées d’abord, sans celles qui n’ont pas de voix juste. Le reste se charge en parlant : un fichier fait quelques dizaines de Ko. */
export function voixAPrecharger(toutes: readonly string[], miniJeu: string | null): string[] {
  const rang = (id: string): number => {
    if (miniJeu && id === `rappel.${miniJeu}`) return 0;
    if (id.startsWith("commun.")) return 1;
    if (id === "notion.chaos") return 2;
    return id.startsWith("notion.") || id.startsWith("nouveaute.") ? 3 : 9;
  };
  return toutes.filter((id) => rang(id) < 9 && dureeVoixMs(id) !== null).sort((a, b) => rang(a) - rang(b));
}
