"use client";

import { useState } from "react";
import { Bouton } from "../composants";
import { FeuillePleinEcran } from "../telephone/PleinEcran";
import type { Plateforme } from "../lib/plein-ecran.ts";

/** Aperçu de développement : la feuille ouverte pour la plateforme forcée. */
export function ApercuPleinEcran({ plateforme, tuto }: { plateforme: Plateforme; tuto: boolean }) {
  const [ouverte, setOuverte] = useState(true);
  return (
    <main className="tel bp-tel" style={{ placeContent: "center", placeItems: "center" }}>
      <Bouton onClick={() => setOuverte(true)}>Rouvrir la feuille</Bouton>
      <FeuillePleinEcran ouverte={ouverte} onFermer={() => setOuverte(false)} forcer={plateforme} tutoInitial={tuto} />
    </main>
  );
}
