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
  /** Texte lu par les lecteurs d’écran. */
  etiquette?: string;
}

/** Temps restant : une barre qui se vide, ou les secondes en chiffres. */
export function Minuteur({ variante = "barre", finA, ...reste }: PropsMinuteur) {
  if (finA === null) return null;
  return variante === "chiffre" ? <Chiffre finA={finA} {...reste} /> : <Barre key={reste.dureeMs === undefined ? finA : "fixe"} finA={finA} {...reste} />;
}

type PropsActif = Omit<PropsMinuteur, "variante" | "finA"> & { finA: number };

function Barre({ finA, maintenant, dureeMs, urgentMs = 3000, etiquette = "Temps restant" }: PropsActif) {
  const [auDepart] = useState(() => Math.max(1000, finA - maintenant()));
  const duree = dureeMs ?? auDepart;
  const fraction = useFractionRestante(finA, duree, maintenant);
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

function Chiffre({ finA, maintenant, urgentMs = 5000, etiquette = "Temps restant" }: PropsActif) {
  // Valeur juste dès la première image : le chiffre ne saute pas à son arrivée.
  const [auDepart] = useState(() => Math.max(0, Math.ceil((finA - maintenant()) / 1000)));
  const secondes = useCompteARebours(finA, maintenant) ?? auDepart;
  return (
    <span className={classes("bp-minuteur-chiffre", secondes * 1000 <= urgentMs && "bp-minuteur-chiffre--urgent")} role="timer" aria-label={`${etiquette}\u00a0: ${secondes} secondes`}>
      {secondes}
    </span>
  );
}
