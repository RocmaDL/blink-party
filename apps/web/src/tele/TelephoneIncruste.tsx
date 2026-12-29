"use client";

// Un téléphone en bas à droite de la télé : le vrai écran du joueur dont c’est le tour, pour suivre la partie depuis le
// canapé. Touche T, ou `?telephone=1`. Le serveur retire de cet écran ce que les autres ne doivent pas voir.
// À la boutique, il se range : l’étal prend tout l’écran et montre déjà les objets, les prix et le temps restant. Il ne revient
// qu’une fois l’étal refermé sur la télé, pas dès que le serveur passe à la suite.

import { useCallback, useEffect, useRef, useState } from "react";
import type { EtatPrive, EtatPublic, Evenement } from "@blink/shared";
import { FERMETURE_ETAL_MS, lireTelephoneMontre, MESSAGE_MIROIR, MESSAGE_MIROIR_PRET, retenirTelephoneMontre, suivreEtal, type MessageMiroir } from "../lib/telephone-tele";

function stockage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Téléphone montré ou rangé ; la touche T bascule. */
export function useTelephoneMontre(): boolean {
  const [montre, setMontre] = useState(() => (typeof window === "undefined" ? false : lireTelephoneMontre(window.location.search, stockage())));
  useEffect(() => {
    const surTouche = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "t" || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      setMontre((avant) => {
        retenirTelephoneMontre(!avant, stockage());
        return !avant;
      });
    };
    window.addEventListener("keydown", surTouche);
    return () => window.removeEventListener("keydown", surTouche);
  }, []);
  return montre;
}

/** L’étal de la boutique couvre l’écran, y compris pendant que Godot finit de le montrer. Sans Godot, l’étape suffit. */
export function useEtalOuvert(etape: EtatPublic["etape"], evenements: readonly Evenement[], plateauPret: boolean): boolean {
  const [avant, setSuivi] = useState<readonly string[] | null>(null);
  const suivi = suivreEtal(avant, etape, evenements);
  if (suivi !== avant) setSuivi(suivi);
  const seReferme = etape !== "station" && suivi !== null && suivi.length === 0;
  useEffect(() => {
    if (!seReferme) return;
    const t = setTimeout(() => setSuivi(null), FERMETURE_ETAL_MS);
    return () => clearTimeout(t);
  }, [seReferme]);
  return etape === "station" || (plateauPret && suivi !== null);
}

export function TelephoneIncruste({ etat, prive, maintenant, visible }: { etat: EtatPublic; prive: EtatPrive | null; maintenant: () => number; visible: boolean }) {
  const cadre = useRef<HTMLIFrameElement>(null);
  /** Nombre de fois où la page du téléphone s’est dite prête : rechargée, elle redemande l’écran en cours. */
  const [pret, setPret] = useState(0);
  useEffect(() => {
    const surMessage = (e: MessageEvent) => {
      if (e.source === cadre.current?.contentWindow && e.origin === window.location.origin && (e.data as { type?: unknown } | null)?.type === MESSAGE_MIROIR_PRET) setPret((n) => n + 1);
    };
    window.addEventListener("message", surMessage);
    return () => window.removeEventListener("message", surMessage);
  }, []);
  const envoyer = useCallback(() => {
    if (!prive) return;
    cadre.current?.contentWindow?.postMessage({ type: MESSAGE_MIROIR, etat, prive, maintenant: maintenant() } satisfies MessageMiroir, window.location.origin);
  }, [etat, prive, maintenant]);
  useEffect(() => {
    if (pret > 0) envoyer();
  }, [pret, envoyer]);
  return (
    <div className={`telephone-tele ${visible && prive ? "telephone-tele--visible" : ""}`} aria-hidden="true">
      <iframe ref={cadre} src="/tele/telephone" title="Téléphone du joueur dont c’est le tour" tabIndex={-1} className="telephone-tele__ecran" />
    </div>
  );
}
