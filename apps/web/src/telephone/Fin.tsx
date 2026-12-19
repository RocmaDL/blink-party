"use client";

import type { EtatPublic, JoueurPublic, MessagesClient } from "@blink/shared";
import { Blink, Piece, Pion } from "../da";
import { pluriel, rangOrdinal } from "../lib/format";

type Envoyer = <K extends keyof MessagesClient>(type: K, message?: MessagesClient[K]) => void;

export function RangFinal({ etat, moi, capitaine, envoyer }: { etat: EtatPublic; moi: JoueurPublic; capitaine: boolean; envoyer: Envoyer }) {
  const entree = etat.fin?.classement.find((c) => c.joueurId === moi.id);
  const rang = entree?.rang ?? moi.rang;
  const filants = (etat.fin?.blinksFilants ?? []).filter((b) => b.gagnants.includes(moi.id));
  return (
    <div className="tel__corps ecran">
      <div className="tel__haut">
        <div className="tel__heros">
          <Pion astre={moi.astre} couleur={moi.couleur} taille={96} />
        </div>
        <p className="doux">Ton rang final</p>
        <span className="tel__geant tel__geant--de" aria-label={`Rang ${rang}`}>{rangOrdinal(rang)}</span>
        <p className="tel__resultats">
          <span><Blink largeur={44} />{entree?.blinks ?? moi.blinks}</span>
          <span><Piece taille={34} />{entree?.pieces ?? moi.pieces}</span>
        </p>
        {filants.map((b) => (
          <span key={b.categorie} className="badge-filant"><Blink largeur={30} />Blink filant{"\u00A0"}: {b.libelle}</span>
        ))}
      </div>
      {capitaine && (
        <div className="tel__bas">
          <button type="button" className="bp-bouton bp-bouton--large" onClick={() => envoyer("rejouer")}>Rejouer</button>
          <button type="button" className="bp-bouton bp-bouton--large bp-bouton--ghost" onClick={() => envoyer("retour_lobby")}>Changer les réglages</button>
          <p className="doux" style={{ textAlign: "center" }}>{pluriel(etat.joueurs.length, "joueur reste", "joueurs restent")} à bord</p>
        </div>
      )}
    </div>
  );
}
