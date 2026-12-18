"use client";

// Calque Next posé sur le plateau Godot : tout ce que Godot ne dessine pas (compte à rebours de
// l’étape en cours, offre de la Station). Les cartes des joueurs, les bannières « Au tour de … »
// et « Tour N / M » sont dessinées par Godot.

import type { EtatPublic } from "@blink/shared";
import { IconeObjet, Pion } from "../da";
import { Piece } from "../da";
import { OBJET } from "../lib/libelles";

export function EcranJeu({ etat, secondes }: { etat: EtatPublic; secondes: number | null }) {
  const enStation = etat.phase === "tour_joueur" && etat.etape === "station" && !!etat.station;
  return (
    <div className="jeu-calque">
      {enStation && <StationTele etat={etat} />}
      {secondes !== null && etat.phase === "tour_joueur" && (
        <span className={`jeu__compte jeu-calque__compte ${secondes <= 3 ? "jeu__compte--urgent" : ""}`} aria-label={`${secondes} secondes`}>
          {secondes}
        </span>
      )}
    </div>
  );
}

function StationTele({ etat }: { etat: EtatPublic }) {
  const station = etat.station;
  if (!station) return null;
  const presents = station.presents.map((id) => etat.joueurs.find((j) => j.id === id)).filter((j) => !!j);
  return (
    <div className="revelation station-tele" role="status">
      <h2>La Station</h2>
      <div className="station-tele__offres">
        {station.offres.map((o) => (
          <div key={o.objet} className="station-tele__offre">
            <IconeObjet id={o.objet} taille={88} />
            <span className="station-tele__nom">{OBJET[o.objet].nom}</span>
            <span className="prix-tele"><Piece taille={52} />{o.prix}</span>
            <span className="t-doux station-tele__stock">{o.stock > 0 ? `${o.stock} en stock` : "épuisé"}</span>
          </div>
        ))}
      </div>
      {presents.length > 0 && (
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <span className="t-doux station-tele__stock">{"Devant la Station :"}</span>
          {presents.map((j) => j && <Pion key={j.id} astre={j.astre} couleur={j.couleur} taille={72} />)}
        </div>
      )}
    </div>
  );
}
