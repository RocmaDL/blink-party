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
    <div className="tel__corps">
      <div className="tel__centre" style={{ flex: 1, justifyContent: "center" }}>
        <Pion astre={moi.astre} couleur={moi.couleur} taille={140} />
        <p className="doux">Ton rang final</p>
        <div className="rang-final">
          <span className="tel__geant" aria-label={`Rang ${rang}`}>{rangOrdinal(rang)}</span>
        </div>
        <p style={{ display: "flex", gap: 24, alignItems: "center", font: "800 24px var(--police-titre)" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><Blink largeur={44} />{entree?.blinks ?? moi.blinks}</span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><Piece taille={34} />{entree?.pieces ?? moi.pieces}</span>
        </p>
        {filants.map((b) => (
          <span key={b.categorie} className="badge-filant"><Blink largeur={30} />Blink filant{" "}: {b.libelle}</span>
        ))}
        <p>Merci d’avoir joué</p>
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
