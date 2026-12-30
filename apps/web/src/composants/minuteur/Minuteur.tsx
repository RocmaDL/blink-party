"use client";

import { useState } from "react";
import { useCompteARebours, useFractionRestante } from "../../lib/horloge";
import { classes } from "../classes";

export interface PropsMinuteur {
  /** Fin, à l’heure du serveur (la valeur `finA` de la vue). `null` : rien ne s’affiche. */
  finA: number | null;
  /** L’heure du serveur, reçue dans les props du mini-jeu. Jamais `Date.now`. */
  maintenant: () => number;
  /** Durée totale, pour la barre. Par défaut : le temps qui reste quand le minuteur apparaît. */
  dureeMs?: number;
  variante?: "barre" | "chiffre";
  /** Seuil de la fin proche. Par défaut 3 s pour la barre, 5 s pour le chiffre. */
  urgentMs?: number;
  /** Invisible tant qu’il reste plus de 10 s, puis il apparaît (la barre est alors pleine). Sa place reste gardée. Le réglage d’un mini-jeu où le temps n’est pas le jeu. */
  discret?: boolean;
  /** Texte lu par les lecteurs d’écran. */
  etiquette?: string;
}

/** Un minuteur discret se montre pour les dernières secondes, pas avant (spécification du 28/12/2026, §1). */
const DISCRET_MS = 10_000;

/** Temps restant : une barre qui se vide, ou les secondes dans un œil qui se ferme. */
export function Minuteur({ variante = "barre", finA, ...reste }: PropsMinuteur) {
  if (finA === null) return null;
  return variante === "chiffre" ? <Chiffre finA={finA} {...reste} /> : <Barre key={reste.dureeMs === undefined ? finA : "fixe"} finA={finA} {...reste} />;
}

type PropsActif = Omit<PropsMinuteur, "variante" | "finA"> & { finA: number };

function Barre({ finA, maintenant, dureeMs, urgentMs = 3000, discret = false, etiquette = "Temps restant" }: PropsActif) {
  const [auDepart] = useState(() => Math.max(1000, finA - maintenant()));
  const duree = discret ? Math.min(DISCRET_MS, dureeMs ?? auDepart) : (dureeMs ?? auDepart);
  const fraction = useFractionRestante(finA, duree, maintenant);
  if (discret && fraction >= 1) return <div className="bp-minuteur bp-minuteur--cache" aria-hidden="true" />;
  return (
    <div
      className={classes("bp-minuteur", fraction * duree <= urgentMs && "bp-minuteur--urgent")}
      role="progressbar"
      aria-label={etiquette}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(fraction * 100)}
      aria-valuetext={`${Math.ceil((fraction * duree) / 1000)} secondes`}
    >
      <i style={{ transform: `scaleX(${fraction})` }} />
    </div>
  );
}

function Chiffre({ finA, maintenant, dureeMs, urgentMs = 5000, discret = false, etiquette = "Temps restant" }: PropsActif) {
  // Valeur juste dès la première image : le chiffre ne saute pas à son arrivée.
  const [auDepart] = useState(() => Math.max(0, Math.ceil((finA - maintenant()) / 1000)));
  const secondes = useCompteARebours(finA, maintenant) ?? auDepart;
  // La paupière est ouverte au départ (ou quand un minuteur discret apparaît) et fermée à la dernière seconde.
  const total = Math.max(1, discret ? DISCRET_MS / 1000 : dureeMs !== undefined ? dureeMs / 1000 : auDepart);
  if (discret && secondes * 1000 > DISCRET_MS) return <span className="bp-minuteur-chiffre bp-minuteur-chiffre--cache" aria-hidden="true">10</span>;
  return (
    <span className={classes("bp-minuteur-chiffre", secondes * 1000 <= urgentMs && "bp-minuteur-chiffre--urgent")} role="timer" aria-label={`${etiquette}\u00a0: ${secondes} secondes`}>
      {secondes}
      <i className="bp-minuteur-chiffre__paupiere" style={{ transform: `scaleY(${1 - Math.min(1, Math.max(0, secondes - 1) / total)})` }} />
    </span>
  );
}
