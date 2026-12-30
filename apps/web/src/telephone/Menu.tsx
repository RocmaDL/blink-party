"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Icone, Interrupteur, Presence } from "../composants";

export interface PropsMenuBandeau {
  /** Vrai pendant le lobby : « Inviter quelqu’un » et « Changer mon profil » n’existent qu’alors. */
  lobby: boolean;
  /** Vrai si l’entrée « Plein écran » a un sens sur cet appareil. */
  pleinEcranPossible: boolean;
  surInviter: () => void;
  surPleinEcran: () => void;
  surProfil: () => void;
  surQuitter: () => void;
  /** Capitaine seulement, pendant la partie : arrête tous les chronos. */
  surPause?: () => void;
  /** Capitaine seulement, s’il y a quelqu’un d’autre à qui donner le rang. */
  surDonnerRang?: () => void;
  /** Capitaine seulement : état du son de la télé et bascule (absent = pas d’entrée dans le menu). */
  sonTele?: { actif: boolean; basculer: () => void };
}

/** Les entrées, bascules comprises. */
const ENTREES = '[role^="menuitem"]';

function Entree({ onClick, children, classe = "" }: { onClick: () => void; children: ReactNode; classe?: string }) {
  return <button type="button" role="menuitem" className={`menu-tel__entree ${classe}`} onClick={onClick}>{children}</button>;
}

/** Menu du bandeau : trois points, 48 × 48 px. Une paupière de papier descend du haut de l’écran ; un appui à côté la relève. */
export function MenuBandeau({ lobby, pleinEcranPossible, surInviter, surPleinEcran, surProfil, surQuitter, surPause, surDonnerRang, sonTele }: PropsMenuBandeau) {
  const [ouvert, setOuvert] = useState(false);
  const bouton = useRef<HTMLButtonElement>(null);
  const liste = useRef<HTMLDivElement>(null);
  const id = useId();

  const fermer = (rendreFocus = true) => {
    setOuvert(false);
    if (rendreFocus) bouton.current?.focus();
  };

  useEffect(() => {
    if (ouvert) liste.current?.querySelector<HTMLElement>(ENTREES)?.focus({ preventScroll: true });
  }, [ouvert]);

  const surClavier = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      fermer();
      return;
    }
    if (event.key === "Tab") {
      fermer(false);
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp" && event.key !== "Home" && event.key !== "End") return;
    event.preventDefault();
    const entrees = [...(liste.current?.querySelectorAll<HTMLElement>(ENTREES) ?? [])];
    if (!entrees.length) return;
    const courant = entrees.indexOf(document.activeElement as HTMLElement);
    let suivant = courant;
    if (event.key === "ArrowDown") suivant = (courant + 1) % entrees.length;
    else if (event.key === "ArrowUp") suivant = (courant - 1 + entrees.length) % entrees.length;
    else if (event.key === "Home") suivant = 0;
    else suivant = entrees.length - 1;
    entrees[suivant]?.focus();
  };

  const choisir = (action: () => void) => () => {
    setOuvert(false);
    action();
  };

  return (
    <div className="menu-tel" onKeyDown={ouvert ? surClavier : undefined}>
      <button
        ref={bouton}
        type="button"
        className="bouton-entete"
        data-menu-bouton=""
        aria-label="Menu"
        aria-haspopup="menu"
        aria-expanded={ouvert}
        aria-controls={ouvert ? id : undefined}
        onClick={() => setOuvert(!ouvert)}
      >
        {ouvert ? <Icone nom="croix" taille={30} /> : (
          <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
            <circle cx="12" cy="4.4" r="2.9" fill="currentColor" />
            <circle cx="12" cy="12" r="2.9" fill="currentColor" />
            <circle cx="12" cy="19.6" r="2.9" fill="currentColor" />
          </svg>
        )}
      </button>
      <Presence>
        {ouvert && (
          <>
            {/* Il prend l’appui : sans lui, fermer le menu au-dessus de « Lancer la partie » la lançait. */}
            <div className="menu-tel__voile" onClick={() => fermer()} />
            <div ref={liste} id={id} role="menu" tabIndex={-1} aria-label="Menu de la partie" className="menu-tel__liste bp-papier">
              {surPause && <Entree onClick={choisir(surPause)}>Mettre en pause</Entree>}
              {lobby && <Entree onClick={choisir(surInviter)}>Inviter quelqu’un</Entree>}
              {sonTele && <Interrupteur role="menuitemcheckbox" className="menu-tel__entree" actif={sonTele.actif} surChange={sonTele.basculer}>Son de la télé</Interrupteur>}
              {pleinEcranPossible && <Entree onClick={choisir(surPleinEcran)}>Plein écran</Entree>}
              {lobby && <Entree onClick={choisir(surProfil)}>Changer mon profil</Entree>}
              {surDonnerRang && <Entree onClick={choisir(surDonnerRang)}>Changer de Capitaine</Entree>}
              <Entree classe="menu-tel__entree--quitter" onClick={choisir(surQuitter)}>Quitter la partie</Entree>
            </div>
          </>
        )}
      </Presence>
    </div>
  );
}
