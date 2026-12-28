"use client";

import { useEffect, useState } from "react";
import type { EtatPublic, JoueurPublic } from "@blink/shared";
import { Bouton } from "../composants";
import { Blink, Mira, Piece, Pion } from "../da";
import { rangOrdinal } from "../lib/format";
import type { Envoyer } from "./commun";

/** Le plateau couronne le gagnant 6,2 s après l’ouverture du podium (`T_GAGNANT` dans scene_podium.gd). */
const COURONNEMENT_MS = 7000;

/**
 * Mon résultat : la place d’abord. Le podium complet est sur la télé. `enDirect` : le podium s’ouvre à l’instant, le
 * téléphone se tait jusqu’au couronnement. Une durée, pas un signal : une télé sans plateau 3D n’en enverrait pas.
 */
export function RangFinal({ etat, moi, capitaine, envoyer, enDirect }: { etat: EtatPublic; moi: JoueurPublic; capitaine: boolean; envoyer: Envoyer; enDirect: boolean }) {
  const [attend, setAttend] = useState(enDirect);
  useEffect(() => {
    if (!attend) return;
    const id = setTimeout(() => setAttend(false), COURONNEMENT_MS);
    return () => clearTimeout(id);
  }, [attend]);
  const entree = etat.fin?.classement.find((c) => c.joueurId === moi.id);
  const rang = entree?.rang ?? moi.rang;
  const blinks = entree?.blinks ?? moi.blinks;
  const pieces = entree?.pieces ?? moi.pieces;
  const filants = (etat.fin?.blinksFilants ?? []).filter((b) => b.gagnants.includes(moi.id));
  if (attend) {
    return (
      <div className="tel__corps attente">
        <div className="attente__centre">
          <Mira taille={132} />
          <h1>Regarde la télé</h1>
        </div>
      </div>
    );
  }
  return (
    <div className="tel__corps fin">
      <div className="fin__haut">
        <Pion astre={moi.astre} couleur={moi.couleur} taille={112} />
        <h1 className="fin__rang" aria-label={`Rang ${rang}`}>{rangOrdinal(rang)}</h1>
        <p className="fin__gains">
          <span role="img" aria-label={`Blinks\u00A0: ${blinks}`}><Blink largeur={48} />{blinks}</span>
          <span role="img" aria-label={`Pièces\u00A0: ${pieces}`}><Piece taille={36} />{pieces}</span>
        </p>
      </div>
      <div className="fin__bas">
        {filants.map((b) => (
          <p key={b.categorie} className="fin__filant"><Blink largeur={34} />Blink filant{"\u00A0"}: {b.libelle}</p>
        ))}
        {etat.souvenirs && etat.souvenirs.nombre > 0 && (
          // Un autre onglet : la partie reste ouverte ici, prête à rejouer.
          <a className="bp-bouton bp-bouton--large bp-bouton--secondaire" href={`/souvenirs/${etat.souvenirs.jeton}`} target="_blank" rel="noopener">Nos souvenirs</a>
        )}
        {capitaine && (
          <>
            <Bouton large onClick={() => envoyer("rejouer")}>Rejouer</Bouton>
            <Bouton variante="secondaire" taille="moyen" large onClick={() => envoyer("retour_lobby")}>Changer les réglages</Bouton>
          </>
        )}
      </div>
    </div>
  );
}
