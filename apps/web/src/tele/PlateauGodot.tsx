"use client";

// Plateau de la Télé : l’iframe Godot (/plateau/index.html), chargée une seule fois dès le lobby.
// Hors des phases de plateau elle est masquée (visibility), jamais démontée ni rechargée : Godot
// garde ses pions, ses cartes et son Blink, et reçoit l’état courant au retour.

import { useEffect, useRef, useState } from "react";
import type { EtatPublic, Evenement } from "@blink/shared";
import { creerPontPlateau } from "../lib/pont-plateau";
import { creerRelaisPlateau, type RelaisPlateau } from "../lib/relais-plateau";

export interface PropsPlateauGodot {
  etat: EtatPublic;
  /** Événements déjà reçus et pas encore joués au montage (reçus pendant la redirection). */
  evenementsEnAttente: Evenement[];
  abonnerEvenements: (cb: (lot: Evenement[]) => void) => () => void;
  /** Godot a fini de jouer ces événements : retire de la file et prévient le serveur (`tele:fini`). */
  confirmerJoues: (ids: string[]) => void;
  visible: boolean;
  onDisponibiliteChange: (pret: boolean, erreur: string | null) => void;
  /** Progression du téléchargement de l’export Godot (0 à 1), envoyée par son shell HTML. */
  onChargement?: (progression: number) => void;
}

declare global {
  interface Window {
    /** Compteurs de diagnostic du plateau (essais de bout en bout). */
    __plateauTele?: { pret: boolean; lots: number; evenements: number; finis: string[]; erreurs: string[]; etat?: EtatPublic; envoyesA: Record<string, number> };
  }
}

export function PlateauGodot({ etat, evenementsEnAttente, abonnerEvenements, confirmerJoues, visible, onDisponibiliteChange, onChargement }: PropsPlateauGodot) {
  const refIframe = useRef<HTMLIFrameElement>(null);
  const refRelais = useRef<RelaisPlateau | null>(null);
  const refEtat = useRef(etat);
  const refAttente = useRef(evenementsEnAttente);
  const refConfirmer = useRef(confirmerJoues);
  const refChargement = useRef(onChargement);
  const [pret, setPret] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    refConfirmer.current = confirmerJoues;
  }, [confirmerJoues]);

  useEffect(() => {
    refChargement.current = onChargement;
  }, [onChargement]);

  useEffect(() => {
    onDisponibiliteChange(pret, erreur);
  }, [pret, erreur, onDisponibiliteChange]);

  useEffect(() => {
    const iframe = refIframe.current;
    if (!iframe) return;
    const diag = { pret: false, lots: 0, evenements: 0, finis: [] as string[], erreurs: [] as string[], envoyesA: {} as Record<string, number> };
    window.__plateauTele = diag;
    const pont = creerPontPlateau(iframe);
    const qualite = new URLSearchParams(window.location.search).get("qualite") === "basse" ? "basse" : "haute";
    const relais = creerRelaisPlateau({
      pont,
      config: { qualite },
      confirmer: (ids) => {
        diag.finis.push(...ids);
        refConfirmer.current(ids);
      },
    });
    refRelais.current = relais;
    const arretPret = pont.surPret(() => {
      diag.pret = true;
      setPret(true);
    });
    const arretChargement = pont.surChargement((p) => refChargement.current?.(p));
    const arretErreur = pont.surErreur((m) => {
      diag.erreurs.push(m);
      setErreur(m);
    });
    // L’état d’abord, puis les événements déjà reçus, puis ceux qui arrivent.
    relais.majEtat(refEtat.current);
    const compter = (lot: Evenement[]) => {
      diag.lots += 1;
      diag.evenements += lot.length;
      for (const e of lot) diag.envoyesA[e.id] = Date.now();
      relais.recevoir(lot);
    };
    if (refAttente.current.length > 0) compter(refAttente.current);
    const arretLots = abonnerEvenements(compter);
    return () => {
      arretLots();
      arretPret();
      arretChargement();
      arretErreur();
      relais.detruire();
      pont.detruire();
      refRelais.current = null;
    };
  }, [abonnerEvenements]);

  useEffect(() => {
    refEtat.current = etat;
    if (window.__plateauTele) window.__plateauTele.etat = etat;
    refRelais.current?.majEtat(etat);
  }, [etat]);

  useEffect(() => {
    refRelais.current?.majVisible(visible);
  }, [visible]);

  return (
    <div className={`plateau-godot ${visible ? "plateau-godot--visible" : ""}`} style={{ pointerEvents: "none" }} aria-hidden={!visible}>
      <iframe
        ref={refIframe}
        src="/plateau/index.html"
        title="Plateau de Blink Party"
        tabIndex={-1}
        allow="autoplay"
        className="plateau-godot__cadre"
      />
      {visible && !pret && !erreur && <p className="plateau-godot__etat">Chargement du plateau…</p>}
      {visible && erreur && <p className="plateau-godot__etat plateau-godot__etat--erreur">Le plateau a un souci. La partie continue.</p>}
    </div>
  );
}
