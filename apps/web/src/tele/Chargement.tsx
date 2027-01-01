"use client";

// Écran de chargement de la Télé : les dix pions dorment, et se réveillent un par un à mesure que le plateau arrive. La barre de
// progression, c’est eux. Il couvre le lobby (monté dessous) jusqu’au `pret` de Godot ; l’accueil montre le même écran.

import { useEffect, useState } from "react";
import { ASTRES, COULEUR_PAR_DEFAUT } from "@blink/shared";
import { Logo, Pion } from "../da";
import { sansRecul } from "../lib/pont-plateau-chargement";

/** Plus grande progression affichée, gardée d’une page à l’autre (accueil → télé) : personne ne se rendort. */
const memoire = { max: 0 };

/** Le rang de réveil de chacun : en désordre, jamais de gauche à droite. */
const REVEILS = [5, 2, 8, 1, 6, 10, 3, 7, 4, 9];

export function Chargement({ progression }: { progression: number }) {
  const [valeur, setValeur] = useState(() => sansRecul(memoire.max, progression));
  const cible = sansRecul(valeur, progression);
  if (cible !== valeur) setValeur(cible);
  useEffect(() => {
    memoire.max = valeur;
  }, [valeur]);

  // Fin du chargement : la prochaine partie repart du début.
  useEffect(() => () => {
    if (memoire.max >= 1) memoire.max = 0;
  }, []);

  return (
    <div className="chargement" role="progressbar" aria-label="La partie se prépare" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(valeur * 100)}>
      <Logo variante="empile" largeur={660} />
      <p className="chargement__texte">La partie se prépare…</p>
      <div className="chargement__colline" />
      <div className="chargement__equipe">
        {ASTRES.map((astre, i) => {
          const debout = valeur * 11 >= REVEILS[i]!;
          return (
            <span key={astre} className={debout ? "chargement__pion chargement__pion--debout" : "chargement__pion"}>
              <Pion astre={astre} couleur={COULEUR_PAR_DEFAUT[astre]} taille={164} regard={debout ? "haut" : "dort"} delai={(i * 0.37) % 1} />
            </span>
          );
        })}
      </div>
    </div>
  );
}
