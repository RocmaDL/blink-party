// Ce qui est tapé sans être validé part quand même vers le serveur : si le temps s’arrête, si le téléphone se verrouille ou si la
// page se recharge, rien n’est perdu. Au plus un envoi toutes les 400 ms, pendant la frappe comprise.
import { useEffect, useRef } from "react";

const PAUSE_MS = 400;

/**
 * `valeur` : ce qui est à l’écran. `gardee` : ce que le serveur avait quand l’écran est arrivé. `actif` : faux une fois la réponse
 * validée, plus rien ne part. Pour plusieurs champs, passer leur `JSON.stringify`.
 */
export function useBrouillon(valeur: string, gardee: string, envoyer: (valeur: string) => void, actif = true): void {
  const suivi = useRef({ valeur, envoyee: gardee, envoyer, minuteur: 0 });
  useEffect(() => {
    const s = suivi.current;
    Object.assign(s, { valeur, envoyer });
    if (!actif) {
      window.clearTimeout(s.minuteur);
      s.minuteur = 0;
    } else if (s.minuteur === 0 && valeur !== s.envoyee) {
      s.minuteur = window.setTimeout(() => {
        s.minuteur = 0;
        if (s.valeur === s.envoyee) return;
        s.envoyee = s.valeur;
        s.envoyer(s.valeur);
      }, PAUSE_MS);
    }
  }, [valeur, envoyer, actif]);
  useEffect(() => {
    const s = suivi.current;
    return () => {
      window.clearTimeout(s.minuteur);
      s.minuteur = 0;
    };
  }, []);
}
