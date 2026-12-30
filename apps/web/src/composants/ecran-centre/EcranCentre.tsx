import { useContext, type ReactNode } from "react";
import type { Regard } from "../../da";
import { classes } from "../classes";
import { Moi } from "../moi";
import { PionJoueur } from "../pion-joueur/PionJoueur";
import type { JoueurAffiche } from "../types";

export interface PropsEcranCentre {
  variante?: "intro" | "envoye" | "resultat";
  /** L’astre qui dépasse derrière la feuille. Par défaut, au téléphone, celui du joueur. */
  joueur?: JoueurAffiche;
  /** Petite ligne au-dessus : « Ton rang », « Extrait 7 ». */
  surtitre?: ReactNode;
  /** Le titre de l’écran : le nom du mini-jeu. */
  titre?: ReactNode;
  /** Le mot ou le nombre géant : le rang, la réponse envoyée, « Raté ». « … » : trois pupilles, le temps que la télé parle. */
  geant?: ReactNode;
  /** `perte` : le géant prend la couleur des pertes. Le mot doit le dire aussi. */
  ton?: "neutre" | "perte";
  /** Une ou deux phrases. */
  children?: ReactNode;
  /** Dernière ligne, plus discrète : « Regarde la télé ». */
  note?: ReactNode;
  /** Un dessin à la place du pion : la mascotte d’un écran d’accueil, un coffre. */
  visuel?: ReactNode;
  /** S’il reste une chose à faire : un ou deux Bouton `large`, sous le pouce. */
  bas?: ReactNode;
  /** Une coche sur le pion, comme à la télé : ma réponse est partie. */
  coche?: boolean;
  /** Où regarde le pion. Par défaut, vers la télé. `clin` : bravo, à garder pour qui a gagné. */
  regard?: Regard;
}

const REGARDS = { intro: "haut-droite", envoye: "haut", resultat: "haut" } as const;

/** Un grand pion, et une seule chose à lire. */
export function EcranCentre({ variante = "resultat", joueur, surtitre, titre, geant, ton = "neutre", children, note, visuel, bas, coche, regard }: PropsEcranCentre) {
  const moi = useContext(Moi);
  const pion = joueur ?? moi;
  // Un mot court remplit la largeur, un long rétrécit : la feuille de style part du nombre de signes.
  // Un chiffre est plus large qu’une lettre : « +142 » tient sur une ligne.
  const signes = typeof geant === "string" || typeof geant === "number" ? String(geant).length + 0.12 * String(geant).replace(/[^\d+]/g, "").length : undefined;
  return (
    <div className={classes("bp-ecran-centre", `bp-ecran-centre--${variante}`)} role={variante === "envoye" ? "status" : undefined}>
      {visuel ? (
        <div className="bp-ecran-centre__visuel">{visuel}</div>
      ) : pion && (
        <span className="bp-ecran-centre__pion" aria-hidden="true">
          <PionJoueur joueur={pion} coche={coche} regard={regard ?? (ton === "perte" ? "bas" : REGARDS[variante])} />
        </span>
      )}
      <div className="bp-ecran-centre__feuille bp-papier">
        {surtitre && <p className="bp-ecran-centre__doux">{surtitre}</p>}
        {titre && <h1 className="bp-ecran-centre__titre">{titre}</h1>}
        {geant !== undefined && geant !== null && (
          <p className={classes("bp-ecran-centre__geant", ton === "perte" && "bp-ecran-centre__geant--perte")} style={signes ? { ["--signes" as string]: signes } : undefined}>
            {geant === "…" ? <span className="bp-ecran-centre__attente"><span className="sr-only">…</span><i /><i /><i /></span> : geant}
          </p>
        )}
        {children !== undefined && children !== null && <div className="bp-ecran-centre__texte">{children}</div>}
        {note && <p className="bp-ecran-centre__doux">{note}</p>}
        {bas && <div className="bp-ecran-centre__bas">{bas}</div>}
      </div>
    </div>
  );
}
