import type { ReactNode } from "react";
import { classes } from "../classes";

export interface PropsBlocTitre {
  /** La question, la réponse ou le nombre. */
  titre: ReactNode;
  /** Petite ligne au-dessus : « Extrait 7 », « Le bon nombre ». */
  surtitre?: ReactNode;
  /** Ligne sous le titre : l’artiste, le pays. */
  sousTitre?: ReactNode;
  /** Un CadreMedia entre le surtitre et le titre. */
  media?: ReactNode;
  variante?: "question" | "reponse" | "chiffre";
  /** Centre le texte : quand l’écran ne montre rien d’autre. */
  centre?: boolean;
}

/** Un titre long, ou un mot qui ne tient pas dans une demi-page à 80 px, descend d’un cran. */
const estLong = (t: string) => t.length > 24 || t.split(/[\s-]+/).some((mot) => mot.length > 10);

/** Le texte principal d’un écran de télé : ce qu’on demande, ou ce qu’il fallait trouver. */
export function BlocTitre({ titre, surtitre, sousTitre, media, variante = "question", centre = false }: PropsBlocTitre) {
  const long = variante === "reponse" && typeof titre === "string" && estLong(titre);
  return (
    <div className={classes("bp-bloc-titre", `bp-bloc-titre--${variante}`, centre && "bp-bloc-titre--centre", long && "bp-bloc-titre--long")}>
      {surtitre && <p className="bp-bloc-titre__surtitre">{surtitre}</p>}
      <div className="bp-bloc-titre__corps">
        {media}
        <h2 className="bp-bloc-titre__titre">{titre}</h2>
        {sousTitre && <p className="bp-bloc-titre__sous-titre">{sousTitre}</p>}
      </div>
    </div>
  );
}
