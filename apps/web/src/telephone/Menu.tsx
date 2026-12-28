"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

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
  /** Prévient le parent que le menu s’ouvre ou se ferme. */
  surChangement?: (ouvert: boolean) => void;
}

function Entree({ onClick, children, danger = false }: { onClick: () => void; children: ReactNode; danger?: boolean }) {
  return (
    <button type="button" role="menuitem" className={`menu-tel__entree ${danger ? "menu-tel__entree--danger" : ""}`} onClick={onClick}>
      {children}
    </button>
  );
}

/** Menu du bandeau : bouton rond de 48 × 48 px (trois points) qui ouvre une liste accessible. */
export function MenuBandeau({ lobby, pleinEcranPossible, surInviter, surPleinEcran, surProfil, surQuitter, surPause, surDonnerRang, sonTele, surChangement }: PropsMenuBandeau) {
  const [ouvert, setOuvert] = useState(false);
  const bouton = useRef<HTMLButtonElement>(null);
  const liste = useRef<HTMLDivElement>(null);
  const id = useId();

  const changer = (valeur: boolean) => {
    setOuvert(valeur);
    surChangement?.(valeur);
  };
  const fermer = (rendreFocus = true) => {
    changer(false);
    if (rendreFocus) bouton.current?.focus();
  };

  useEffect(() => {
    if (!ouvert) return;
    liste.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const dehors = (event: PointerEvent) => {
      const cible = event.target as Node;
      if (liste.current?.contains(cible) || bouton.current?.contains(cible)) return;
      setOuvert(false);
      surChangement?.(false);
    };
    document.addEventListener("pointerdown", dehors);
    return () => document.removeEventListener("pointerdown", dehors);
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
    const entrees = [...(liste.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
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
    changer(false);
    action();
  };

  return (
    <div className="menu-tel" onKeyDown={ouvert ? surClavier : undefined}>
      <button
        ref={bouton}
        type="button"
        className="menu-tel__bouton"
        data-menu-bouton=""
        aria-label="Menu"
        aria-haspopup="menu"
        aria-expanded={ouvert}
        aria-controls={ouvert ? id : undefined}
        onClick={() => changer(!ouvert)}
      >
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
          <circle cx="12" cy="5" r="2.4" fill="currentColor" />
          <circle cx="12" cy="12" r="2.4" fill="currentColor" />
          <circle cx="12" cy="19" r="2.4" fill="currentColor" />
        </svg>
      </button>
      {ouvert && (
        <div ref={liste} id={id} role="menu" aria-label="Menu de la partie" className="menu-tel__liste">
          {surPause && <Entree onClick={choisir(surPause)}>Mettre en pause</Entree>}
          {lobby && <Entree onClick={choisir(surInviter)}>Inviter quelqu’un</Entree>}
          {sonTele && (
            <button type="button" role="menuitemcheckbox" aria-checked={sonTele.actif} className="menu-tel__entree menu-tel__entree--bascule" onClick={sonTele.basculer}>
              <span>Son de la télé</span>
              <span className="menu-tel__etat">{sonTele.actif ? "Activé" : "Coupé"}</span>
            </button>
          )}
          {pleinEcranPossible && <Entree onClick={choisir(surPleinEcran)}>Plein écran</Entree>}
          {lobby && <Entree onClick={choisir(surProfil)}>Changer mon profil</Entree>}
          {surDonnerRang && <Entree onClick={choisir(surDonnerRang)}>Changer de Capitaine</Entree>}
          <Entree danger onClick={choisir(surQuitter)}>Quitter la partie</Entree>
        </div>
      )}
    </div>
  );
}
