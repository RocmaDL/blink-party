"use client";

// Le Capitaine donne son rang : une feuille avec les joueurs qui peuvent le prendre, un appui, c’est fait.

import { useRef, useState } from "react";
import type { EtatPublic } from "@blink/shared";
import { Bouton, Feuille, PionJoueur } from "../composants";
import { Casquette, coiffe } from "../da";
import { candidatsCapitaine } from "../lib/capitaine";
import { vibrer } from "./commun";

/** Le temps que la casquette se pose sur sa tête, avant que la feuille redescende. */
const CASQUETTE_MS = 320;

/** À poser dans `<Presence>`. */
export function FeuilleRang({ etat, moi, donner, fermer }: { etat: EtatPublic; moi: string; donner: (joueurId: string) => void; fermer: () => void }) {
  const [choisi, setChoisi] = useState<string | null>(null);
  const candidats = candidatsCapitaine(etat, moi);
  // Fermer la feuille pendant que la casquette se pose, c’est changer d’avis : la demande ne part pas.
  const pose = useRef(0);
  const annuler = () => {
    clearTimeout(pose.current);
    fermer();
  };
  return (
    <Feuille titre={"Qui devient Capitaine\u00A0?"} fermer={annuler}>
      {candidats.length > 0 ? <p className="sr-only">Pause, son de la télé et réglages passent sur son téléphone.</p> : <p>Aucun autre téléphone n’est connecté pour l’instant.</p>}
      <div className="lobby-equipe lobby-equipe--noms rang-candidats" role="group" aria-label="Joueurs">
        {candidats.map((j, i) => (
          <button
            key={j.id}
            type="button"
            className="lobby-place"
            data-choisi={choisi === j.id || undefined}
            onClick={() => {
              if (choisi) return;
              vibrer(10);
              setChoisi(j.id);
              pose.current = window.setTimeout(() => donner(j.id), CASQUETTE_MS);
            }}
          >
            <span className="lobby-joueur" style={coiffe(j.astre)}>
              <PionJoueur joueur={j} variante="colonne" regard={choisi === j.id ? "surpris" : undefined} delai={(i * 0.37) % 1} />
              <span aria-hidden="true"><Casquette /></span>
            </span>
          </button>
        ))}
      </div>
      <Bouton variante="secondaire" large data-focus-initial onClick={annuler}>Annuler</Bouton>
    </Feuille>
  );
}
