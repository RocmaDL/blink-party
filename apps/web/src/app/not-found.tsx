"use client";

import Link from "next/link";
import { EcranCentre } from "../composants";
import { Mira } from "../da";

/** Adresse mal tapée. Un code de partie inconnu, lui, se règle sur l’écran de la partie. */
export default function PageIntrouvable() {
  return (
    <main className="tel bp-tel">
      <EcranCentre visuel={<Mira taille={200} />} titre="Cette page n’existe pas" bas={<Link className="bp-bouton bp-bouton--large" href="/j">Saisir un code</Link>} />
    </main>
  );
}
