"use client";

import type { Evenement, EtatPublic } from "@blink/shared";
import { De, IconeObjet, Logo, Mira, Pion } from "../da";
import { OBJET, nomObjet } from "../lib/libelles";
import { Classement } from "./Classement";
import { PlateauTele } from "./PlateauTele";
import type { Bandeau, Pastille } from "./mise-en-scene";
import { Blink, Piece } from "../da";
import { pluriel } from "../lib/format";

function consigne(etat: EtatPublic): string {
  switch (etat.phase) {
    case "annonce":
      return `Navette ${etat.plateau.navetteOuverte} ouverte. Le Blink est par là.`;
    case "objets_de":
      return "Tout le monde lance";
    case "revelation":
      return "Les dés sont jetés";
    case "route":
      return "Choisis ta route";
    case "deplacement":
      return "En route";
    case "blink":
      return `Le Blink est là. ${etat.plateau.prixBlink} pièces ?`;
    case "resolution":
      return "Les cases entrent en jeu";
    case "station":
      return "La Station est ouverte";
    default:
      return "";
  }
}

export function EcranJeu({
  etat,
  evenements,
  onEvenementsJoues,
  pastilles,
  bandeau,
  journal,
  secondes,
  miraVisible,
  masquee = false,
}: {
  etat: EtatPublic;
  evenements: Evenement[];
  onEvenementsJoues: (ids: string[]) => void;
  pastilles: Record<string, Pastille[]>;
  bandeau: Bandeau | null;
  journal: Evenement[];
  secondes: number | null;
  miraVisible: boolean;
  masquee?: boolean;
}) {
  const parId = new Map(etat.joueurs.map((j) => [j.id, j]));
  const montrerPret = etat.phase === "objets_de" || etat.phase === "route" || etat.phase === "blink";
  const phrase = consigne(etat);

  return (
    <div
      className="tele-ecran"
      aria-hidden={masquee}
      style={{ padding: 0, visibility: masquee ? "hidden" : "visible", pointerEvents: masquee ? "none" : undefined }}
    >
      <div className="jeu__entete">
        <Logo variante="petit" largeur={240} />
        <span className="jeu__tour">Tour {etat.tour}{" / "}{etat.reglages.toursTotal}</span>
      </div>

      <div className="jeu__plateau">
        <PlateauTele etat={etat} evenements={evenements} onEvenementsJoues={onEvenementsJoues} />
      </div>

      {etat.phase === "revelation" && <Revelation etat={etat} journal={journal} />}
      {etat.phase === "station" && etat.station && <StationTele etat={etat} />}

      <aside className="jeu__classement" aria-label="Classement permanent">
        <Classement etat={etat} pastilles={pastilles} montrerPret={montrerPret} />
      </aside>

      <div className="jeu__bas">
        <div key={bandeau?.id ?? "consigne"} className={`jeu__consigne ${bandeau ? "jeu__consigne--event" : ""}`} role={bandeau ? "status" : undefined}>
          <span>{bandeau ? bandeau.texte : phrase}</span>
          {!bandeau && etat.phase === "objets_de" && (
            <span className="t-doux" style={{ marginLeft: "auto", fontSize: 36 }}>
              {pluriel(etat.joueurs.filter((j) => j.aAgi).length, "prêt", "prêts")}
            </span>
          )}
        </div>
        {secondes !== null && (
          <span className={`jeu__compte ${secondes <= 3 ? "jeu__compte--urgent" : ""}`} aria-label={`${secondes} secondes`}>
            {secondes}
          </span>
        )}
      </div>

      <div className="jeu__blink">
        <Blink largeur={84} />
        <span>
          Case {etat.plateau.caseBlink}
          <br />
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <Piece taille={36} /> {etat.plateau.prixBlink}
          </span>
        </span>
      </div>

      {miraVisible && (
        <div className="mira-coin">
          <Mira taille={160} />
        </div>
      )}
      {/* parId reste utile aux enfants futurs ; évite un avertissement si la révélation est absente */}
      <span hidden>{parId.size}</span>
    </div>
  );
}

function Revelation({ etat, journal }: { etat: EtatPublic; journal: Evenement[] }) {
  const lignes = etat.joueurs.map((j) => {
    const de = [...journal].reverse().find((e) => e.type === "de" && e.joueurId === j.id && e.tour === etat.tour);
    const objets = journal.filter((e) => e.type === "objet_utilise" && e.joueurId === j.id && e.tour === etat.tour);
    return { j, de: de && de.type === "de" ? de : null, objets };
  });
  return (
    <div className="revelation" role="status">
      <h2>Les dés et les objets</h2>
      {lignes.map(({ j, de, objets }) => (
        <div key={j.id} className="rev-ligne">
          <Pion astre={j.astre} couleur={j.couleur} taille={72} />
          <span className="rev-ligne__nom">
            {j.pseudo}
            {objets.map((o) =>
              o.type === "objet_utilise" ? (
                <span key={o.id} className="rev-ligne__objet" style={{ marginLeft: 16 }}>
                  {nomObjet(o.objet)}
                </span>
              ) : null,
            )}
          </span>
          {de ? (
            <span className="rev-ligne__des">
              {de.valeurs.map((v, i) => (
                <De key={i} valeur={v} taille={72} />
              ))}
              <span className="rev-ligne__total">{de.total}</span>
            </span>
          ) : (
            <span className="t-doux" style={{ fontSize: 36 }}>…</span>
          )}
        </div>
      ))}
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
            <span className="prix-tele"><Piece taille={44} />{o.prix}</span>
            <span className="t-doux" style={{ fontSize: 36 }}>{o.stock > 0 ? `${o.stock}\u00A0en stock` : "épuisé"}</span>
          </div>
        ))}
      </div>
      {presents.length > 0 && (
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <span className="t-doux" style={{ fontSize: 36 }}>{"Devant la Station\u00A0:"}</span>
          {presents.map((j) => j && <Pion key={j.id} astre={j.astre} couleur={j.couleur} taille={72} />)}
        </div>
      )}
    </div>
  );
}
