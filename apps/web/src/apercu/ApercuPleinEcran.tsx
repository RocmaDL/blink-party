"use client";

import { useState } from "react";
import { BoutonPleinEcran, FeuillePleinEcran } from "../telephone/PleinEcran";
import type { Plateforme } from "../lib/plein-ecran.ts";

/** Aperçu de développement : un faux bandeau avec le bouton rond, et la feuille ouverte pour la plateforme forcée. */
export function ApercuPleinEcran({ plateforme, tuto }: { plateforme: Plateforme; tuto: boolean }) {
  const [ouverte, setOuverte] = useState(true);
  return (
    <main className="tel bp-tel" style={{ height: "100dvh", overflow: "hidden" }}>
      <div className="bp-entete" style={{ gridTemplateColumns: "1fr auto" }}>
        <strong style={{ font: "800 20px var(--police-titre)" }}>Aperçu : {plateforme}</strong>
        <BoutonPleinEcran forcer={plateforme} />
      </div>
      <div className="tel__corps tel__centre" style={{ justifyContent: "center" }}>
        <button type="button" className="bp-bouton" onClick={() => setOuverte(true)}>
          Rouvrir la feuille
        </button>
      </div>
      <FeuillePleinEcran ouverte={ouverte} onFermer={() => setOuverte(false)} forcer={plateforme} tutoInitial={tuto} />
    </main>
  );
}
