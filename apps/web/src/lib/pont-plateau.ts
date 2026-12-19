import type { EtatPublic, Evenement } from "@blink/shared";

/**
 * Pont entre la page télé (Next) et l’iframe Godot du plateau (`postMessage`).
 * Messages versionnés `{ type, version: 1, donnees }`.
 *
 * Next → Godot : `config`, `etat`, `evenements`.
 * Godot → Next : `pret`, `fini` (ids des événements joués), `erreur`, `chargement`
 * (`{ progression: 0..1 }`, envoyé par le shell HTML de l’export pendant le téléchargement).
 * Un type inconnu est ignoré sans erreur.
 *
 * Godot met plusieurs secondes à charger : avant `pret`, le pont garde la dernière
 * `config`, le dernier `etat` et la file des `evenements`, puis les rejoue dans l’ordre
 * dès que Godot est prêt. Si l’iframe est rechargée (nouveau `pret`), il renvoie la
 * config et l’état courants (sans rejouer les événements déjà transmis).
 */

export const VERSION_PONT = 1;

export interface ConfigPlateau {
  /** « haute » : ombres et contours ; « basse » : appareil faible. */
  qualite: "haute" | "basse";
  [cle: string]: unknown;
}

export interface MessagePont {
  type: string;
  version: number;
  donnees: unknown;
}

export interface PontPlateau {
  envoyerConfig(config: ConfigPlateau): void;
  envoyerEtat(etat: EtatPublic): void;
  envoyerEvenements(lot: Evenement[]): void;
  /** Appelé quand Godot a joué un lot : renvoie les identifiants des événements joués. */
  surFini(cb: (ids: string[]) => void): () => void;
  surPret(cb: () => void): () => void;
  surErreur(cb: (message: string) => void): () => void;
  estPret(): boolean;
  detruire(): void;
}

/** Le pont tel que le crée `creerPontPlateau` : en plus, la progression du téléchargement. */
export interface PontPlateauComplet extends PontPlateau {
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
  let dernierEtat: EtatPublic | null = null;
  let fileEvenements: Evenement[][] = [];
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
      if (dernierEtat) poster("etat", dernierEtat);
      if (premier) {
        const lots = fileEvenements;
        fileEvenements = [];
        for (const lot of lots) poster("evenements", lot);
      }
      auxPret.forEach((cb) => cb());
    } else if (m.type === "fini") {
      const d = m.donnees as { ids?: unknown } | null;
      const ids = Array.isArray(d?.ids) ? (d.ids as unknown[]).filter((x): x is string => typeof x === "string") : [];
      auxFini.forEach((cb) => cb(ids));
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
      dernierEtat = e;
      if (pret) poster("etat", e);
    },
    envoyerEvenements(lot) {
      if (lot.length === 0) return;
      if (pret) poster("evenements", lot);
      else fileEvenements.push(lot);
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
      auxFini.clear();
      auxPret.clear();
      auxErreur.clear();
      auxChargement.clear();
      fileEvenements = [];
    },
  };
}
