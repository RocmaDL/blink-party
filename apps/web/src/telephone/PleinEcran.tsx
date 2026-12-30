"use client";

import { useCallback, useMemo, useState, useSyncExternalStore, type MouseEvent } from "react";
import "../styles/plein-ecran.css";
import { Bouton, Feuille, Presence } from "../composants";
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

  return { ...etat, aProposer, entrerPleinEcran, quitterPleinEcran, installer, marquerVue };
}

/* ------------------------------------------------------------------ */
/* Icônes (SVG, jamais d’émoji)                                        */
/* ------------------------------------------------------------------ */

const trait = { fill: "none", stroke: "currentColor", strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;

function IconeEtape({ nom }: { nom: Etape["icone"] }) {
  const p = { viewBox: "0 0 32 32", width: 40, height: 40, "aria-hidden": true, focusable: false } as const;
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
/* Feuille                                                             */
/* ------------------------------------------------------------------ */

/** Ce qu’on cherche des yeux dans le navigateur : les mots entre guillemets, sinon la phrase sans son verbe ni sa suite. */
const motDe = ({ texte }: Etape) => texte.split(/«\u00A0|\u00A0»/).slice(1, -1).join("") || texte.replace(/^Touche |, puis .*$| \(.*\)/g, "");

export type PropsFeuille = {
  ouverte: boolean;
  onFermer: () => void;
  /** Force une plateforme (page d’aperçu). */
  forcer?: Plateforme;
  /** Ouvre directement le tuto d’installation (aperçu). */
  tutoInitial?: boolean;
};

/** Feuille « Joue en plein écran ». La fermer la marque comme vue. */
export function FeuillePleinEcran({ ouverte, onFermer, forcer, tutoInitial = false }: PropsFeuille) {
  return <Presence>{ouverte && <FeuilleOuverte onFermer={onFermer} forcer={forcer} tutoInitial={tutoInitial} />}</Presence>;
}

function FeuilleOuverte({ onFermer, forcer, tutoInitial }: Omit<PropsFeuille, "ouverte"> & { tutoInitial: boolean }) {
  const { plateforme, disponible, invite: inviteDispo, entrerPleinEcran, installer, marquerVue } = usePleinEcran({ forcer });
  const [tuto, setTuto] = useState(tutoInitial);
  const [message, setMessage] = useState("");

  const fermer = () => {
    marquerVue();
    onFermer();
  };
  // Le bouton touché s’en va : le focus passe d’abord à la feuille, sinon il se perdrait.
  const montrerTuto = (valeur: boolean, e: MouseEvent<HTMLElement>) => {
    e.currentTarget.closest<HTMLElement>('[role="dialog"]')?.focus();
    setTuto(valeur);
  };

  const passer = async () => {
    const ok = await entrerPleinEcran();
    if (ok) fermer();
    else setMessage("Le plein écran n’est pas possible ici. Essaie l’écran d’accueil.");
  };
  const ajouter = async (e: MouseEvent<HTMLElement>) => {
    if (!inviteDispo) return montrerTuto(true, e);
    await installer();
    fermer();
  };
  const ouvrirNav = async () => setMessage((await ouvrirDansNavigateur()) ?? "");

  const info = contenuTuto(plateforme);
  const integre = plateforme === "integre";
  const ios = plateforme === "ios-safari" || plateforme === "ios-autre";
  const peutPasser = disponible && !ios && !integre;
  const etapes = tuto || !peutPasser;
  const note = message || (etapes && info.note);

  return (
    <Feuille titre={integre ? info.titre : ios ? "Mets Blink Party sur ton écran d’accueil" : "Joue en plein écran"} fermer={fermer}>
      {!integre && <p>{etapes ? "Tu retrouves la partie en un geste." : "Plus de place pour jouer."}</p>}
      {etapes && (
        <ol className="pe-etapes" aria-label={integre ? "Étape" : info.titre}>
          {info.etapes.map((etape) => (
            <li key={etape.texte} className="pe-etape">
              <span className="pe-etape__dessin"><IconeEtape nom={etape.icone} /></span>
              <span className="pe-etape__mot" aria-hidden="true">{motDe(etape)}</span>
              <span className="sr-only">{etape.texte}</span>
            </li>
          ))}
        </ol>
      )}
      {note && <p role={message ? "status" : undefined}>{note}</p>}

      {integre && <Bouton large onClick={() => void ouvrirNav()}>{libelleOuvrirNavigateur(typeof navigator === "undefined" ? "" : navigator.userAgent)}</Bouton>}
      {peutPasser && !tuto && (
        <>
          <Bouton large onClick={() => void passer()}>Passer en plein écran</Bouton>
          <Bouton large variante="secondaire" onClick={(e) => void ajouter(e)}>L’ajouter à l’écran d’accueil</Bouton>
        </>
      )}
      {peutPasser && tuto && <Bouton large variante="secondaire" onClick={(e) => montrerTuto(false, e)}>Retour</Bouton>}
      <Bouton large variante="secondaire" onClick={fermer}>Plus tard</Bouton>
    </Feuille>
  );
}
