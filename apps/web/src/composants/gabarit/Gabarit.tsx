import type { ReactNode } from "react";
import { classes } from "../classes";

export interface PropsGabarit {
  /** La consigne, en une phrase, tout en haut. */
  consigne: ReactNode;
  /** Un Minuteur, sous la consigne. */
  minuteur?: ReactNode;
  /** La zone du jeu. */
  children: ReactNode;
  /** L’action, sous le pouce : un Bouton `large`, ou une note. */
  bas?: ReactNode;
  variante?: "centre" | "plein" | "clavier";
}

/** Écran de jeu du téléphone en trois bandes : la consigne, le jeu, l’action. */
export function Gabarit({ consigne, minuteur, children, bas, variante = "centre" }: PropsGabarit) {
  return (
    <div className={classes("bp-gabarit", `bp-gabarit--${variante}`)}>
      <div className="bp-gabarit__haut">
        <div className="bp-gabarit__consigne">{consigne}</div>
        {minuteur}
      </div>
      <div className="bp-gabarit__milieu">{children}</div>
      {bas !== undefined && bas !== null && <div className="bp-gabarit__bas">{bas}</div>}
    </div>
  );
}
