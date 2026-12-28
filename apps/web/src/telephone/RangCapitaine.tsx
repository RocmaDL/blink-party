"use client";

// Le Capitaine donne son rang : une feuille avec les joueurs qui peuvent le prendre, un appui, c’est fait.

import type { EtatPublic } from "@blink/shared";
import { Bouton, Ligne, PionJoueur } from "../composants";
import { candidatsCapitaine } from "../lib/capitaine";
import { Dialogue } from "./Lobby";

export function FeuilleRang({ etat, moi, donner, fermer }: { etat: EtatPublic; moi: string; donner: (joueurId: string) => void; fermer: () => void }) {
  const candidats = candidatsCapitaine(etat, moi);
  return (
    <Dialogue titreId="rang-titre" classe="lobby-confirmation" fermer={fermer} enfants={
      <>
        <h2 id="rang-titre">Qui devient Capitaine{"\u00A0"}?</h2>
        <p className="lobby-sous-titre">{candidats.length > 0 ? "Pause, son de la télé et réglages passent sur son téléphone." : "Aucun autre téléphone n’est connecté pour l’instant."}</p>
        <div className="rang-candidats">
          {candidats.map((j) => (
            <Ligne key={j.id} debut={<span aria-hidden="true"><PionJoueur joueur={j} taille={40} /></span>} titre={j.pseudo} surAppui={() => donner(j.id)} />
          ))}
        </div>
        <Bouton variante="secondaire" taille="moyen" large data-focus-initial onClick={fermer}>Annuler</Bouton>
      </>
    } />
  );
}
