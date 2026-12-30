import { Pion, type Regard } from "../../da";
import { classes } from "../classes";
import { Icone } from "../icone/Icone";
import type { JoueurAffiche } from "../types";

export interface PropsPionJoueur {
  joueur: JoueurAffiche;
  variante?: "seul" | "pastille" | "colonne";
  /** Côté du pion en pixels. Par défaut : 48 au téléphone, 84 sur la télé. */
  taille?: number;
  /** Une coche sur le pion : il a joué, il est prêt. */
  coche?: boolean;
  /** Ce que la coche ou son absence veut dire, pour les lecteurs d’écran : « a répondu ». */
  statut?: string;
  /** Décalage du clignement, de 0 à 1, pour que les pions ne clignent pas ensemble. */
  delai?: number;
  /** Où il regarde : ce qui se passe, celui qui joue. Absent : droit devant lui. */
  regard?: Regard;
}

/** Un joueur : son astre à sa couleur, son pseudo. Déconnecté, il passe à 40 % d’opacité. */
export function PionJoueur({ joueur, variante = "seul", taille, coche = false, statut, delai = 0, regard }: PropsPionJoueur) {
  const absent = joueur.connecte === false;
  const lu = [joueur.pseudo, statut, absent ? "en orbite" : ""].filter(Boolean).join(", ");
  return (
    <span className={classes("bp-pion-joueur", variante !== "seul" && `bp-pion-joueur--${variante}`, coche && "bp-pion-joueur--coche", joueur.astre === "comete" && "bp-pion-joueur--comete")} style={{ ["--joueur" as string]: `var(--j-${joueur.couleur})`, ...(taille ? { ["--pion" as string]: `${taille}px` } : {}) }}>
      <span className="bp-pion-joueur__pion">
        <Pion astre={joueur.astre} couleur={joueur.couleur} taille={taille ?? 64} delai={delai} estompe={absent} regard={absent ? "dort" : regard} />
        {coche && (
          <span className="bp-pion-joueur__coche" aria-hidden="true">
            <Icone nom="coche" />
          </span>
        )}
      </span>
      {variante === "seul" ? (
        <span className="sr-only">{lu}</span>
      ) : (
        <span className="bp-pion-joueur__nom">
          {joueur.pseudo}
          {lu !== joueur.pseudo && <span className="sr-only">{lu.slice(joueur.pseudo.length)}</span>}
        </span>
      )}
    </span>
  );
}
