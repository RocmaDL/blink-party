import type { ReactNode } from "react";
import { classes } from "../classes";

export interface PropsColonnes {
  /** Ce qu’on regarde d’abord : la question, la réponse, une carte. */
  gauche: ReactNode;
  /** Les joueurs : ListeJoueurs ou Classement. */
  droite: ReactNode;
  variante?: "moities" | "etroite" | "large" | "classement";
}

/** Écran de télé en deux colonnes : le sujet à gauche, les joueurs à droite. */
export function Colonnes({ gauche, droite, variante = "moities" }: PropsColonnes) {
  return (
    <div className={classes("bp-colonnes", variante !== "moities" && `bp-colonnes--${variante}`)}>
      <div className="bp-colonnes__cote">{gauche}</div>
      <div className="bp-colonnes__cote">{droite}</div>
    </div>
  );
}
