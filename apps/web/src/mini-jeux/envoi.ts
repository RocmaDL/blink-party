// Réponse envoyée depuis le téléphone : affichée tout de suite, sans attendre l’aller-retour jusqu’au serveur.
import { useEffect, useState } from "react";

/** Au-delà, un message envoyé est considéré comme perdu. */
const SANS_CONFIRMATION_MS = 3000;

/**
 * `confirmee` : la réponse gardée par le serveur, telle que la vue la rend, ou `null`. Rend la réponse à montrer comme
 * envoyée, et la fonction à appeler au moment de l’envoi. Sans confirmation du serveur, la saisie se rouvre au lieu de
 * rester sur « Envoyé ».
 */
export function useEnvoi<T>(confirmee: T | null): [T | null, (valeur: T) => void] {
  const [locale, setLocale] = useState<T | null>(null);
  useEffect(() => {
    if (locale === null || confirmee !== null) return;
    const id = window.setTimeout(() => setLocale(null), SANS_CONFIRMATION_MS);
    return () => window.clearTimeout(id);
  }, [locale, confirmee]);
  return [confirmee ?? locale, setLocale];
}
