import { useContext, type ReactNode } from "react";
import { classes } from "../classes";
import { Moi } from "../moi";
import { PionJoueur } from "../pion-joueur/PionJoueur";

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
  /** La réponse est partie et le jeu reste affiché : le pion saute et lève les yeux vers la télé. */
  envoye?: boolean;
}

/** Écran de jeu du téléphone : la consigne et le temps sur la couleur du joueur, le jeu et l’action sur une feuille. */
export function Gabarit({ consigne, minuteur, children, bas, variante = "centre", envoye = false }: PropsGabarit) {
  const moi = useContext(Moi);
  return (
    <div className={classes("bp-gabarit", `bp-gabarit--${variante}`, envoye && "bp-gabarit--envoye")}>
      <div className="bp-gabarit__haut">
        <div className="bp-gabarit__consigne">{consigne}</div>
        {moi && <span className="bp-gabarit__pion" aria-hidden="true"><PionJoueur joueur={moi} regard="bas" /></span>}
        {minuteur}
      </div>
      <div className="bp-gabarit__feuille bp-papier">
        <div className="bp-gabarit__milieu">{children}</div>
        {bas !== undefined && bas !== null && <div className="bp-gabarit__bas">{bas}</div>}
      </div>
    </div>
  );
}
