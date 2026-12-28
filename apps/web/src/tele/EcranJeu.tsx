"use client";

// Calque Next posé sur le plateau Godot : le compte à rebours de l’étape en cours, dans ses dernières secondes.
// Tout le reste (scores, carte du joueur, étal de la boutique et son temps restant) est dessiné par Godot.
// Sans Godot, la boutique garde ici un panneau de secours.

import type { EtatPublic } from "@blink/shared";
import { Piece } from "../da";
import { ImageObjet } from "../da/objet";
import { OBJET } from "../lib/libelles";

/** Le compte à rebours n’apparaît qu’à la fin : avant, il n’aide personne et charge l’écran. */
const COMPTE_VISIBLE_S = 10;

export function EcranJeu({ etat, secondes, plateauPret }: { etat: EtatPublic; secondes: number | null; plateauPret: boolean }) {
  const enStation = etat.phase === "tour_joueur" && etat.etape === "station" && !!etat.station;
  // l’étal en 3D a sa propre barre de temps
  const compte = secondes !== null && secondes <= COMPTE_VISIBLE_S && etat.phase === "tour_joueur" && !(enStation && plateauPret);
  return (
    <div className="jeu-calque">
      {enStation && !plateauPret && <StationDeSecours etat={etat} />}
      {compte && (
        <span className={`jeu__compte jeu-calque__compte ${secondes <= 3 ? "jeu__compte--urgent" : ""}`} aria-label={`${secondes} secondes`}>
          {secondes}
        </span>
      )}
    </div>
  );
}

function StationDeSecours({ etat }: { etat: EtatPublic }) {
  const station = etat.station;
  if (!station) return null;
  return (
    <div className="revelation station-tele" role="status">
      <h2>La boutique</h2>
      <div className="station-tele__offres">
        {station.offres.map((o) => (
          <div key={o.objet} className="station-tele__offre">
            <ImageObjet id={o.objet} taille={112} />
            <span className="station-tele__nom">{OBJET[o.objet].nom}</span>
            {o.stock > 0 ? <span className="prix-tele"><Piece taille={44} />{o.prixRemise ?? o.prix}</span> : <span className="prix-tele t-doux">Épuisé</span>}
          </div>
        ))}
      </div>
    </div>
  );
}
