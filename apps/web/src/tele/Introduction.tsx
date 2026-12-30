"use client";

// Attente du dé d’ordre, à la télé. Le début de partie lui-même est un film (PresentationTele.tsx).

import { useEffect, useState } from "react";
import { dureeMs, type EtatPublic } from "@blink/shared";
import { PionJoueur } from "../composants";
import { calqueOrdreVisible } from "../lib/introduction";
import { Rangee } from "./Rangee";

/** L’écran tient encore le temps du suspense (`de` de rythme.json) : le dernier dé tombe, puis il s’ouvre sur la réponse. À égalité,
 * il revient : `sauf`, ceux qui n’ont pas à relancer (`null` au premier lancer). */
export function useQuiCommence(etat: EtatPublic): { sauf: readonly string[] | null } | null {
  const attend = calqueOrdreVisible(etat);
  const [tenu, setTenu] = useState(attend);
  const [sauf, setSauf] = useState<readonly string[] | null>(null);
  if (attend && !tenu) {
    setTenu(true);
    if (sauf) setSauf(etat.joueurs.filter((j) => j.aAgi).map((j) => j.id));
  }
  useEffect(() => {
    if (attend || !tenu) return;
    const t = setTimeout(() => {
      setTenu(false);
      setSauf([]);
    }, dureeMs("de") - 300);
    return () => clearTimeout(t);
  }, [attend, tenu]);
  return tenu && etat.phase === "ordre_passage" ? { sauf } : null;
}

/** « Qui commence ? » : un dé tombe devant celui qui a lancé (`aAgi`), les autres ont une place vide. Pas de compte à rebours : on
 * attend chacun, et ceux qui ont lancé regardent celui qu’on attend. */
export function QuiJoueEnPremier({ etat, sauf = null }: { etat: EtatPublic; sauf?: readonly string[] | null }) {
  const attendu = etat.joueurs.findIndex((j) => !j.aAgi);
  return (
    <div className="tele-ecran tele-ecran--sol ordre" data-sol="menthe" data-tous={attendu < 0 || undefined} data-relance={sauf !== null || undefined}>
      <h1 className="tele-titre ordre__titre">Qui commence{"\u00A0"}?</h1>
      <p className="tele-consigne"><span className="sr-only">Le plus haut commence. </span>{sauf ? "Égalité\u00A0: relancez le dé" : "Lancez le dé sur vos téléphones"}</p>
      <Rangee joueurs={etat.joueurs}>
        {(j, i) => (
          <span className={j.aAgi && !sauf?.includes(j.id) ? "ordre__place intro__carte--pret" : "ordre__place"}>
            <span className="ordre__pion" aria-hidden="true">
              <PionJoueur joueur={j} regard={!j.aAgi ? "bas" : attendu < 0 ? "haut" : i < attendu ? "droite" : "gauche"} delai={(i * 0.37) % 1} />
            </span>
            {/* La valeur n’est pas publique : le dé est retourné, elle se découvre sur le plateau. */}
            {!sauf?.includes(j.id) && <span className="ordre__de" aria-hidden="true">{j.aAgi && "?"}</span>}
            <span className="sr-only">{j.aAgi ? "Lancé" : "En attente"}</span>
          </span>
        )}
      </Rangee>
    </div>
  );
}
