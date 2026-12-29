"use client";

// Pendant un film de présentation : ce qu’il faut retenir, en gros, et de quoi le passer. Le même vote sert à l’entraînement,
// dans un bandeau au-dessus du mini-jeu. On passe quand tout le monde est d’accord : c’est le serveur qui compte.

import { useContext, useEffect, useState } from "react";
import type { JoueurPublic, PresentationPublique, VoteDePassage } from "@blink/shared";
import { Bouton } from "../composants";
import { Pion } from "../da";
import { compteVote } from "../lib/presentation";
import "../styles/presentation.css";
import { LienContexte, vibrer, type Envoyer } from "./commun";

/** Sans réponse du serveur au bout de ce délai, le bouton revient : l’appui s’est perdu. */
const REARMEMENT_MS = 4000;

function VotePasser({ vote, moi, envoyer, large = false }: { vote: VoteDePassage; moi: string; envoyer: Envoyer; large?: boolean }) {
  const { enLigne, jeton } = useContext(LienContexte);
  const reference = `${vote.cle}|${jeton}`;
  const [envoi, setEnvoi] = useState<string | null>(null);
  useEffect(() => {
    if (envoi === null) return;
    const id = setTimeout(() => setEnvoi(null), REARMEMENT_MS);
    return () => clearTimeout(id);
  }, [envoi]);
  const aVote = vote.passes.includes(moi);
  const passer = () => {
    vibrer(10);
    setEnvoi(reference);
    envoyer("passer", { cle: vote.cle });
  };
  const compte = compteVote(vote);
  return (
    <Bouton variante="secondaire" taille="moyen" large={large} className="passer-vote" etat={aVote ? "fait" : envoi === reference ? "attente" : "repos"} disabled={!enLigne} onClick={passer}>
      <span>{aVote ? `Tu as voté, ${compte}` : vote.passes.length > 0 ? `Passer, ${compte}` : "Passer"}</span>
    </Bouton>
  );
}

/** `confie` : un bot joue à la place de ce joueur, le serveur n’attend pas son vote. */
export function PresentationTel({ presentation, moi, confie, envoyer }: { presentation: PresentationPublique; moi: JoueurPublic; confie: boolean; envoyer: Envoyer }) {
  return (
    <div className="tel__corps attente">
      <div className="attente__centre">
        <div className="vedette"><Pion astre={moi.astre} couleur={moi.couleur} taille={112} /></div>
        <h1>{presentation.titre}</h1>
        <p className="presentation-tel__resume">{presentation.resume}</p>
        <p className="attente__phrase">Regarde la télé</p>
      </div>
      {!confie && <div className="attente__bas"><VotePasser vote={presentation} moi={moi.id} envoyer={envoyer} large /></div>}
    </div>
  );
}

/** Le bandeau de la manche d’essai, au-dessus du mini-jeu. */
export function EssaiTel({ vote, moi, envoyer }: { vote: VoteDePassage | undefined; moi: string; envoyer: Envoyer }) {
  return (
    <div className="essai-tel">
      <p role="status"><b>Entraînement</b> ça ne compte pas</p>
      {vote && <VotePasser vote={vote} moi={moi} envoyer={envoyer} />}
    </div>
  );
}
