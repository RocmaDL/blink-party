import type { EtatPublic, Evenement } from "@blink/shared";
import type { NiveauImage } from "./appareil-plateau";
import { garderEtat } from "./heure-serveur.ts";

/**
 * Pont entre la page télé (Next) et l’iframe Godot du plateau (`postMessage`).
 * Messages versionnés `{ type, version: 1, donnees }`.
 *
 * Next → Godot : `config`, `etat`, `evenements`, `miniJeu` (`{ id, vue, maintenant, pause }`, puis `{ id: null }` à la fin),
 * `voix` (`{ active }` : quelqu’un parle, voix off ou film ; Godot baisse sa musique et son ambiance, puis les remonte).
 * Godot → Next : `pret`, `joue` (`{ ids }` : il COMMENCE à montrer ces événements, c’est le moment où la page les dit à voix
 * haute), `fini` (ids des événements joués), `erreur`, `chargement`
 * (`{ progression: 0..1 }`, envoyé par le shell HTML de l’export pendant le téléchargement), `miniJeuPret`
 * (`{ id }` : la scène de ce mini-jeu est dessinée ; `{ id: null }` : elle ne peut plus l’être).
 * Un type inconnu est ignoré sans erreur.
 *
 * Godot met plusieurs secondes à charger : avant `pret`, le pont garde la dernière
 * `config`, le dernier `etat` et la file des `evenements`, puis les rejoue dans l’ordre
 * dès que Godot est prêt. Si l’iframe est rechargée (nouveau `pret`), il renvoie la
 * config, l’état et le mini-jeu courants (sans rejouer les événements déjà transmis).
 */

export const VERSION_PONT = 1;

export interface ConfigPlateau {
  /** Qualité d’image demandée ; « auto » : Godot la choisit d’après l’appareil (scripts/outils/qualite.gd). */
  niveau: NiveauImage;
  [cle: string]: unknown;
}

export interface MessagePont {
  type: string;
  version: number;
  donnees: unknown;
}

/** Un mini-jeu joué par le plateau : la vue de la télé, et de quoi dire l’heure au moment de l’envoi. */
export interface MiniJeuPlateau {
  id: string;
  vue: unknown;
  pause: boolean;
  maintenant: () => number;
}

export interface PontPlateau {
  envoyerConfig(config: ConfigPlateau): void;
  envoyerEtat(etat: EtatPublic): void;
  envoyerEvenements(lot: Evenement[]): void;
  /** `null` : le mini-jeu est fini, Godot rend le plateau. */
  envoyerMiniJeu(miniJeu: MiniJeuPlateau | null): void;
  /** Mini-jeu dont la scène est dessinée ; `null` : aucune (scène en panne, iframe rechargée, mini-jeu fini). */
  surMiniJeuPret(cb: (id: string | null) => void): () => void;
  /** Appelé quand Godot a joué un lot : renvoie les identifiants des événements joués. */
  surFini(cb: (ids: string[]) => void): () => void;
  surPret(cb: () => void): () => void;
  surErreur(cb: (message: string) => void): () => void;
  estPret(): boolean;
  detruire(): void;
}

/** Le pont tel que le crée `creerPontPlateau` : en plus de ce qui sert au relais, la voix et la progression du téléchargement. */
export interface PontPlateauComplet extends PontPlateau {
  /** Vrai : quelqu’un parle, le plateau baisse sa musique. */
  envoyerVoix(active: boolean): void;
  /** Appelé quand Godot commence à montrer des événements. */
  surJoue(cb: (ids: string[]) => void): () => void;
  /** Progression du téléchargement de l’export Godot, de 0 à 1 (messages `chargement` du shell). */
  surChargement(cb: (progression: number) => void): () => void;
}

/** Ce dont le pont a besoin de la fenêtre (facilite les tests sans navigateur). */
export interface EcouteurFenetre {
  addEventListener(type: "message", cb: (e: MessageEvent) => void): void;
  removeEventListener(type: "message", cb: (e: MessageEvent) => void): void;
}

export interface OptionsPont {
  /** Fenêtre qui reçoit les messages (par défaut `window`). */
  fenetre?: EcouteurFenetre;
  /** Origine attendue pour les messages de Godot (par défaut l’origine de la page). */
  origine?: string;
}

const lireIds = (donnees: unknown): string[] => {
  const ids = (donnees as { ids?: unknown } | null)?.ids;
  return Array.isArray(ids) ? ids.filter((x): x is string => typeof x === "string") : [];
};

function lireMessage(brut: unknown): MessagePont | null {
  let m: unknown = brut;
  if (typeof brut === "string") {
    try {
      m = JSON.parse(brut);
    } catch {
      return null;
    }
  }
  if (typeof m !== "object" || m === null) return null;
  const o = m as Record<string, unknown>;
  if (typeof o.type !== "string" || o.version !== VERSION_PONT) return null;
  return { type: o.type, version: o.version, donnees: o.donnees };
}

export function creerPontPlateau(iframe: HTMLIFrameElement, options: OptionsPont = {}): PontPlateauComplet {
  const fenetre: EcouteurFenetre = options.fenetre ?? window;
  const origine = options.origine ?? (typeof location !== "undefined" ? location.origin : "*");

  let pret = false;
  let config: ConfigPlateau | null = null;
  let dernierEtat: (() => EtatPublic) | null = null;
  let fileEvenements: Evenement[][] = [];
  let miniJeu: (() => unknown) | null = null;
  let voix = false;
  const auxJoue = new Set<(ids: string[]) => void>();
  const auxMiniJeu = new Set<(id: string | null) => void>();
  const auxFini = new Set<(ids: string[]) => void>();
  const auxPret = new Set<() => void>();
  const auxErreur = new Set<(message: string) => void>();
  const auxChargement = new Set<(progression: number) => void>();

  const poster = (type: string, donnees: unknown): void => {
    const cible = iframe.contentWindow;
    if (!cible) return;
    const msg: MessagePont = { type, version: VERSION_PONT, donnees };
    cible.postMessage(msg, origine);
  };

  const surMessage = (e: MessageEvent): void => {
    // Seule l’iframe du plateau, de la même origine, est écoutée.
    if (e.source !== iframe.contentWindow) return;
    if (origine !== "*" && e.origin !== origine) return;
    const m = lireMessage(e.data);
    if (!m) return;
    if (m.type === "pret") {
      const premier = !pret;
      pret = true;
      if (config) poster("config", config);
      if (dernierEtat) poster("etat", dernierEtat());
      auxMiniJeu.forEach((cb) => cb(null));
      if (miniJeu) poster("miniJeu", miniJeu());
      if (voix) poster("voix", { active: true });
      if (premier) {
        const lots = fileEvenements;
        fileEvenements = [];
        for (const lot of lots) poster("evenements", lot);
      }
      auxPret.forEach((cb) => cb());
    } else if (m.type === "fini") {
      const ids = lireIds(m.donnees);
      auxFini.forEach((cb) => cb(ids));
    } else if (m.type === "joue") {
      const ids = lireIds(m.donnees);
      auxJoue.forEach((cb) => cb(ids));
    } else if (m.type === "miniJeuPret") {
      const d = m.donnees as { id?: unknown } | null;
      auxMiniJeu.forEach((cb) => cb(miniJeu && typeof d?.id === "string" ? d.id : null));
    } else if (m.type === "chargement") {
      const d = m.donnees as { progression?: unknown } | null;
      const p = d?.progression;
      if (typeof p === "number" && Number.isFinite(p)) {
        const borne = Math.min(1, Math.max(0, p));
        auxChargement.forEach((cb) => cb(borne));
      }
    } else if (m.type === "erreur") {
      const d = m.donnees as { message?: unknown } | null;
      auxErreur.forEach((cb) => cb(typeof d?.message === "string" ? d.message : "erreur inconnue"));
    }
  };
  fenetre.addEventListener("message", surMessage);

  return {
    envoyerConfig(c) {
      config = c;
      if (pret) poster("config", c);
    },
    envoyerEtat(e) {
      dernierEtat = garderEtat(e);
      if (pret) poster("etat", e);
    },
    envoyerEvenements(lot) {
      if (lot.length === 0) return;
      if (pret) poster("evenements", lot);
      else fileEvenements.push(lot);
    },
    envoyerMiniJeu(m) {
      if (m) {
        const { id, vue, pause, maintenant } = m;
        miniJeu = () => ({ id, vue, pause, maintenant: maintenant() });
        if (pret) poster("miniJeu", miniJeu());
      } else if (miniJeu) {
        miniJeu = null;
        auxMiniJeu.forEach((cb) => cb(null));
        if (pret) poster("miniJeu", { id: null });
      }
    },
    envoyerVoix(active) {
      if (voix === active) return;
      voix = active;
      if (pret) poster("voix", { active });
    },
    surJoue(cb) {
      auxJoue.add(cb);
      return () => auxJoue.delete(cb);
    },
    surMiniJeuPret(cb) {
      auxMiniJeu.add(cb);
      return () => auxMiniJeu.delete(cb);
    },
    surFini(cb) {
      auxFini.add(cb);
      return () => auxFini.delete(cb);
    },
    surPret(cb) {
      auxPret.add(cb);
      return () => auxPret.delete(cb);
    },
    surErreur(cb) {
      auxErreur.add(cb);
      return () => auxErreur.delete(cb);
    },
    surChargement(cb) {
      auxChargement.add(cb);
      return () => auxChargement.delete(cb);
    },
    estPret: () => pret,
    detruire() {
      fenetre.removeEventListener("message", surMessage);
      auxMiniJeu.clear();
      auxJoue.clear();
      auxFini.clear();
      auxPret.clear();
      auxErreur.clear();
      auxChargement.clear();
      fileEvenements = [];
    },
  };
}
