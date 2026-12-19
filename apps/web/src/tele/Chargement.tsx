"use client";

// Écran de chargement de la Télé : fond outremer uni, logo, le Blink qui cligne de temps en temps,
// « La partie se prépare… » et une barre qui se remplit (transform seulement, jamais en jaune).
// Il couvre le lobby (monté dessous) jusqu’au `pret` de Godot ; l’accueil montre le même écran.

import { useEffect, useRef, useState } from "react";
import { Blink, Logo } from "../da";
import { sansRecul } from "../lib/pont-plateau-chargement";

/** Plus grande progression affichée, gardée d’une page à l’autre (accueil → télé) : pas de saut. */
const memoire = { max: 0 };

/** Délais irréguliers entre deux clins d’œil (ms), réglés à la main. */
const DELAIS_CLIN = [1500, 3700, 2300, 4600, 2900];

export function Chargement({ progression }: { progression: number }) {
  const [valeur, setValeur] = useState(() => sansRecul(memoire.max, progression));
  const cible = sansRecul(valeur, progression);
  if (cible !== valeur) setValeur(cible);
  useEffect(() => {
    memoire.max = valeur;
  }, [valeur]);
  const [clin, setClin] = useState(0);
  const rang = useRef(0);

  // Fin du chargement : la prochaine partie repart du début de la barre.
  useEffect(() => () => {
    if (memoire.max >= 1) memoire.max = 0;
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let t: ReturnType<typeof setTimeout>;
    const suivant = () => {
      t = setTimeout(() => {
        setClin((n) => n + 1);
        suivant();
      }, DELAIS_CLIN[rang.current++ % DELAIS_CLIN.length]);
    };
    suivant();
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="chargement" role="progressbar" aria-label="La partie se prépare" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(valeur * 100)}>
      <Logo variante="empile" largeur={520} />
      <Blink largeur={160} clin={clin} className="chargement__blink" />
      <p className="chargement__texte">La partie se prépare…</p>
      <div className="chargement__piste">
        <div className="chargement__remplissage" style={{ transform: `scaleX(${valeur})` }} />
      </div>
    </div>
  );
}
