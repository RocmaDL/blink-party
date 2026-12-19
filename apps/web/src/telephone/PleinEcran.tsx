"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import "../styles/plein-ecran.css";
import {
  contenuTuto,
  detecterPlateforme,
  estInstallee,
  libelleOuvrirNavigateur,
  ouvrirDansNavigateur,
  peutPleinEcranParPlateforme,
  pleinEcranDisponible,
  type Etape,
  type Plateforme,
} from "../lib/plein-ecran.ts";

/* ------------------------------------------------------------------ */
/* Magasin partagé : l’invite d’installation peut arriver avant que le */
/* premier composant ne soit monté, on l’écoute donc dès le chargement. */
/* ------------------------------------------------------------------ */

type InviteInstallation = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type EtatMagasin = {
  pret: boolean;
  plateforme: Plateforme;
  installe: boolean;
  actif: boolean;
  disponible: boolean;
  vue: boolean;
  invite: boolean;
};

const CLE_VUE = "blink.pleinecran.vue";
const ETAT_SERVEUR: EtatMagasin = {
  pret: false,
  plateforme: "bureau",
  installe: false,
  actif: false,
  disponible: false,
  vue: false,
  invite: false,
};

type DocPleinEcran = Document & {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => Promise<void> | void;
};
type ElPleinEcran = HTMLElement & { webkitRequestFullscreen?: (opts?: FullscreenOptions) => Promise<void> | void };

let invite: InviteInstallation | null = null;
let instantane: EtatMagasin = ETAT_SERVEUR;
let initialise = false;
const abonnes = new Set<() => void>();

function lireVue(): boolean {
  try {
    return window.localStorage.getItem(CLE_VUE) === "1";
  } catch {
    return false;
  }
}

function calculer(): EtatMagasin {
  const doc = document as DocPleinEcran;
  const nav = navigator as Navigator & { standalone?: boolean };
  return {
    pret: true,
    plateforme: detecterPlateforme(nav.userAgent, { pointsTactiles: nav.maxTouchPoints }),
    installe: estInstallee({
      modeAffichage: (nom) => typeof window.matchMedia === "function" && window.matchMedia(`(display-mode: ${nom})`).matches,
      standaloneIos: nav.standalone === true,
    }),
    actif: Boolean(doc.fullscreenElement || doc.webkitFullscreenElement),
    disponible: pleinEcranDisponible(doc),
    vue: lireVue(),
    invite: invite !== null,
  };
}

function actualiser() {
  instantane = calculer();
  abonnes.forEach((f) => f());
}

function initialiser() {
  if (initialise || typeof window === "undefined") return;
  initialise = true;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    invite = e as InviteInstallation;
    actualiser();
  });
  window.addEventListener("appinstalled", () => {
    invite = null;
    actualiser();
  });
  document.addEventListener("fullscreenchange", actualiser);
  document.addEventListener("webkitfullscreenchange", actualiser);
  window.addEventListener("storage", actualiser);
  if (typeof window.matchMedia === "function") {
    for (const nom of ["fullscreen", "standalone"]) window.matchMedia(`(display-mode: ${nom})`).addEventListener("change", actualiser);
  }
  instantane = calculer();
}
initialiser();

function abonner(f: () => void) {
  abonnes.add(f);
  return () => {
    abonnes.delete(f);
  };
}
const lireInstantane = () => instantane;
const lireServeur = () => ETAT_SERVEUR;

/* ------------------------------------------------------------------ */
/* Hook                                                                */
/* ------------------------------------------------------------------ */

export type OptionsPleinEcran = {
  /** Force une plateforme (page d’aperçu) : le plein écran y est alors présenté comme possible sur Android. */
  forcer?: Plateforme;
};

export function usePleinEcran(options: OptionsPleinEcran = {}) {
  const base = useSyncExternalStore(abonner, lireInstantane, lireServeur);
  const { forcer } = options;

  const etat = useMemo<EtatMagasin>(() => {
    if (!forcer) return base;
    return { ...base, pret: true, plateforme: forcer, installe: false, actif: false, disponible: peutPleinEcranParPlateforme(forcer), vue: false };
  }, [base, forcer]);

  const entrerPleinEcran = useCallback(async (): Promise<boolean> => {
    const el = document.documentElement as ElPleinEcran;
    const demander = el.requestFullscreen ?? el.webkitRequestFullscreen;
    if (typeof demander !== "function") return false;
    try {
      await demander.call(el, { navigationUI: "hide" });
    } catch {
      return false;
    }
    try {
      const orientation = screen.orientation as (ScreenOrientation & { lock?: (o: string) => Promise<void> }) | undefined;
      await orientation?.lock?.("portrait");
    } catch {
      /* Verrou refusé (cas courant) : le plein écran reste actif. */
    }
    return true;
  }, []);

  const quitterPleinEcran = useCallback(async () => {
    const doc = document as DocPleinEcran;
    try {
      if (doc.exitFullscreen) await doc.exitFullscreen();
      else await doc.webkitExitFullscreen?.();
    } catch {
      /* Rien à faire. */
    }
  }, []);

  const installer = useCallback(async (): Promise<boolean> => {
    if (!invite) return false;
    const demande = invite;
    invite = null;
    actualiser();
    try {
      await demande.prompt();
      const choix = await demande.userChoice;
      return choix.outcome === "accepted";
    } catch {
      return false;
    }
  }, []);

  const marquerVue = useCallback(() => {
    try {
      window.localStorage.setItem(CLE_VUE, "1");
    } catch {
      /* Stockage indisponible : la proposition pourra revenir, sans gravité. */
    }
    actualiser();
  }, []);

  /** Vrai si la proposition automatique (une seule fois par appareil) peut s’afficher. */
  const aProposer = etat.pret && !etat.installe && !etat.vue && etat.plateforme !== "bureau";
  /** Vrai si le bouton rond « Plein écran » doit s’afficher. */
  const boutonVisible = etat.pret && etat.disponible && !etat.actif && !etat.installe && etat.plateforme !== "integre";

  return { ...etat, aProposer, boutonVisible, entrerPleinEcran, quitterPleinEcran, installer, marquerVue };
}

/* ------------------------------------------------------------------ */
/* Icônes (SVG, jamais d’émoji)                                        */
/* ------------------------------------------------------------------ */

const trait = { fill: "none", stroke: "currentColor", strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;

function IconeAgrandir() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false" {...trait}>
      <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
    </svg>
  );
}

function IconeEtape({ nom }: { nom: Etape["icone"] }) {
  const p = { viewBox: "0 0 32 32", width: 32, height: 32, "aria-hidden": true, focusable: false } as const;
  switch (nom) {
    case "partager":
      return (
        <svg {...p} {...trait}>
          <path d="M11 13H9a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2h-2" />
          <path d="M16 20V5M11 10l5-5 5 5" />
        </svg>
      );
    case "ecran-accueil":
      return (
        <svg {...p} {...trait}>
          <rect x="6" y="6" width="20" height="20" rx="5" />
          <path d="M16 11v10M11 16h10" />
        </svg>
      );
    case "ajouter":
      return (
        <svg {...p} {...trait}>
          <rect x="6" y="6" width="20" height="20" rx="5" />
          <path d="M11.5 16.5l3 3 6-6.5" />
        </svg>
      );
    case "menu-points":
      return (
        <svg {...p} fill="currentColor">
          <circle cx="16" cy="7" r="2.6" />
          <circle cx="16" cy="16" r="2.6" />
          <circle cx="16" cy="25" r="2.6" />
        </svg>
      );
    case "menu-barres":
      return (
        <svg {...p} {...trait}>
          <path d="M6 9h20M6 16h20M6 23h20" />
        </svg>
      );
    case "installer":
      return (
        <svg {...p} {...trait}>
          <path d="M16 5v14M10 14l6 6 6-6" />
          <path d="M6 24h20" />
        </svg>
      );
    case "ouvrir":
      return (
        <svg {...p} {...trait}>
          <path d="M13 7H8a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h15a2 2 0 0 0 2-2v-5" />
          <path d="M18 6h8v8M26 6L15 17" />
        </svg>
      );
  }
}

/* ------------------------------------------------------------------ */
/* Bouton rond                                                         */
/* ------------------------------------------------------------------ */

/** Petit bouton rond de 48 × 48 px, à placer dans le bandeau. Il disparaît seul quand il n’a plus de sens. */
export function BoutonPleinEcran({ forcer, className = "" }: { forcer?: Plateforme; className?: string }) {
  const { boutonVisible, entrerPleinEcran } = usePleinEcran({ forcer });
  if (!boutonVisible) return null;
  return (
    <button type="button" className={`pe-bouton ${className}`.trim()} aria-label="Plein écran" onClick={() => void entrerPleinEcran()}>
      <IconeAgrandir />
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Feuille                                                             */
/* ------------------------------------------------------------------ */

const FOCALISABLES = 'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

export type PropsFeuille = {
  ouverte: boolean;
  onFermer: () => void;
  /** Force une plateforme (page d’aperçu). */
  forcer?: Plateforme;
  /** Ouvre directement le tuto d’installation (aperçu). */
  tutoInitial?: boolean;
};

/** Feuille « Joue en plein écran » : monte du bas, focus piégé, Échap pour fermer. Fermer la marque comme vue. */
export function FeuillePleinEcran({ ouverte, onFermer, forcer, tutoInitial = false }: PropsFeuille) {
  if (!ouverte) return null;
  return <FeuilleOuverte onFermer={onFermer} forcer={forcer} tutoInitial={tutoInitial} />;
}

function FeuilleOuverte({ onFermer, forcer, tutoInitial }: Omit<PropsFeuille, "ouverte"> & { tutoInitial: boolean }) {
  const { plateforme, disponible, invite: inviteDispo, entrerPleinEcran, installer, marquerVue } = usePleinEcran({ forcer });
  const [tuto, setTuto] = useState(tutoInitial);
  const [message, setMessage] = useState("");
  const feuille = useRef<HTMLDivElement>(null);
  const idTitre = useId();

  const fermer = useCallback(() => {
    marquerVue();
    onFermer();
  }, [marquerVue, onFermer]);

  // Focus : on retient l’élément d’origine, on place le focus dans la feuille et on le rend à la fermeture.
  useEffect(() => {
    const origine = document.activeElement as HTMLElement | null;
    // On focalise la feuille elle-même : pas de double anneau sur le bouton à l’ouverture automatique.
    // Le clavier (Tab) atteint ensuite le bouton principal, avec son anneau :focus-visible.
    feuille.current?.focus();
    return () => origine?.focus?.();
  }, [tuto]);

  const surClavier = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      fermer();
      return;
    }
    if (e.key !== "Tab" || !feuille.current) return;
    const liste = Array.from(feuille.current.querySelectorAll<HTMLElement>(FOCALISABLES));
    if (liste.length === 0) return;
    const premier = liste[0];
    const dernier = liste[liste.length - 1];
    if (e.shiftKey && document.activeElement === premier) {
      e.preventDefault();
      dernier?.focus();
    } else if (!e.shiftKey && document.activeElement === dernier) {
      e.preventDefault();
      premier?.focus();
    }
  };

  const passer = async () => {
    const ok = await entrerPleinEcran();
    if (ok) fermer();
    else setMessage("Le plein écran n’est pas possible ici. Essaie l’écran d’accueil.");
  };

  const ajouter = async () => {
    if (inviteDispo) {
      await installer();
      fermer();
      return;
    }
    setTuto(true);
  };

  const ouvrirNav = async () => setMessage((await ouvrirDansNavigateur()) ?? "");

  const info = contenuTuto(plateforme);
  const ios = plateforme === "ios-safari" || plateforme === "ios-autre";
  const peutPasser = disponible && !ios && plateforme !== "integre";
  const montrerEtapes = tuto || !peutPasser;

  return (
    <div className="pe-fond" onClick={fermer}>
      <div
        ref={feuille}
        className="pe-feuille"
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitre}
        tabIndex={-1}
        data-plateforme={plateforme}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={surClavier}
      >
        <h2 id={idTitre} className="pe-titre">
          {plateforme === "integre" ? info.titre : ios ? "Mets Blink Party sur ton écran d’accueil" : "Joue en plein écran"}
        </h2>
        {plateforme !== "integre" && (
          <p className="pe-motivation">
            {peutPasser && !tuto ? "Plus de place pour jouer, sans la barre du navigateur." : "Tu retrouves la partie en un geste."}
          </p>
        )}

        {montrerEtapes && (
          <ol className="pe-etapes" aria-label={plateforme === "integre" ? "Étape" : info.titre}>
            {info.etapes.map((etape) => (
              <li key={etape.texte} className="pe-etape">
                <span className="pe-etape__icone">
                  <IconeEtape nom={etape.icone} />
                </span>
                <span className="pe-etape__texte">{etape.texte}</span>
              </li>
            ))}
          </ol>
        )}
        {info.note && montrerEtapes && <p className="pe-note">{info.note}</p>}
        {message && (
          <p role="status" className="pe-note">
            {message}
          </p>
        )}

        <div className="pe-actions">
          {plateforme === "integre" && (
            <button type="button" className="bp-bouton bp-bouton--large pe-principal" data-pe-principal onClick={ouvrirNav}>
              {libelleOuvrirNavigateur(typeof navigator === "undefined" ? "" : navigator.userAgent)}
            </button>
          )}
          {peutPasser && !tuto && (
            <>
              <button type="button" className="bp-bouton bp-bouton--large pe-principal" data-pe-principal onClick={passer}>
                Passer en plein écran
              </button>
              <button type="button" className="pe-secondaire" onClick={ajouter}>
                L’ajouter à l’écran d’accueil
              </button>
            </>
          )}
          {peutPasser && tuto && (
            <button type="button" className="pe-secondaire" onClick={() => setTuto(false)}>
              Retour
            </button>
          )}
          <button type="button" className="pe-secondaire pe-plus-tard" onClick={fermer}>
            Plus tard
          </button>
        </div>
      </div>
    </div>
  );
}
