import type { ReactNode } from "react";
import { classes } from "../classes";
import { PionJoueur } from "../pion-joueur/PionJoueur";
import type { JoueurAffiche } from "../types";

export interface PropsEcranCentre {
  variante?: "intro" | "envoye" | "resultat";
  /** Montre l’astre du joueur au-dessus du texte. */
  joueur?: JoueurAffiche;
  /** Petite ligne au-dessus : « Ton rang », « Extrait 7 ». */
  surtitre?: ReactNode;
  /** Le titre de l’écran : le nom du mini-jeu. */
  titre?: ReactNode;
  /** Le mot ou le nombre géant : le rang, la réponse envoyée, « Raté ». */
  geant?: ReactNode;
  /** `perte` : le géant prend la couleur des pertes. Le mot doit le dire aussi. */
  ton?: "neutre" | "perte";
  /** Une ou deux phrases. */
  children?: ReactNode;
  /** Dernière ligne, plus discrète : « Regarde la télé ». */
  note?: ReactNode;
}

const TAILLE_PION = { intro: 120, envoye: 96, resultat: 72 } as const;

/** Écran sans action : tout est centré, une seule chose à lire. */
export function EcranCentre({ variante = "resultat", joueur, surtitre, titre, geant, ton = "neutre", children, note }: PropsEcranCentre) {
  return (
    <div className={classes("bp-ecran-centre", `bp-ecran-centre--${variante}`)} role={variante === "envoye" ? "status" : undefined}>
      {joueur && (
        <span className="bp-ecran-centre__pion" aria-hidden="true">
          <PionJoueur joueur={joueur} taille={TAILLE_PION[variante]} />
        </span>
      )}
      {surtitre && <p className="bp-ecran-centre__doux">{surtitre}</p>}
      {titre && <h1 className="bp-ecran-centre__titre">{titre}</h1>}
      {geant !== undefined && geant !== null && <p className={classes("bp-ecran-centre__geant", ton === "perte" && "bp-ecran-centre__geant--perte")}>{geant}</p>}
      {children !== undefined && children !== null && <div className="bp-ecran-centre__texte">{children}</div>}
      {note && <p className="bp-ecran-centre__doux">{note}</p>}
    </div>
  );
}
