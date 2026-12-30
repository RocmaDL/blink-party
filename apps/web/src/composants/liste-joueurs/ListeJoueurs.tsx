import type { ReactNode } from "react";
import { classes } from "../classes";
import { Ligne } from "../ligne/Ligne";
import { PionJoueur } from "../pion-joueur/PionJoueur";
import type { JoueurAffiche } from "../types";

export interface LigneListe {
  joueur: JoueurAffiche;
  /** L’état en un mot ou deux : « a répondu », « réfléchit ». */
  statut?: string;
  /** Un nombre ou un texte mis en avant, tout à droite : « +244 ». */
  valeur?: ReactNode;
  /** `fait` : il a joué. `partiel` : il a trouvé une partie. */
  accent?: "aucun" | "partiel" | "fait";
}

export interface PropsListeJoueurs {
  /** Une entrée par joueur, dans l’ordre d’affichage. */
  lignes: LigneListe[];
  /** Nom de la liste pour les lecteurs d’écran : « Réponses ». */
  etiquette: string;
  variante?: "cartes" | "compacte" | "rangee";
  /** Télé, `cartes` ou `compacte` : la ligne porte beaucoup (un état et des vies, deux pastilles). Textes à 36 px, marges serrées, et un pseudo trop long passe à la ligne : il ne finit jamais par « … ». */
  chargee?: boolean;
}

/** Les joueurs et leur état pendant une manche. L’ordre vient du serveur : rien n’est trié ici. */
export function ListeJoueurs({ lignes, etiquette, variante = "cartes", chargee = false }: PropsListeJoueurs) {
  return (
    <ul className={classes("bp-liste-joueurs", variante !== "cartes" && `bp-liste-joueurs--${variante}`, chargee && "bp-liste-joueurs--chargee")} aria-label={etiquette}>
      {lignes.map(({ joueur, statut, valeur, accent }, i) => (
        <li key={joueur.id ?? joueur.pseudo} style={{ ["--joueur" as string]: `var(--j-${joueur.couleur})` }}>
          {variante === "rangee" ? (
            <PionJoueur joueur={joueur} coche={accent === "fait"} statut={statut} delai={(i * 0.3) % 1} />
          ) : (
            <Ligne
              variante={variante === "compacte" ? "nue" : "pleine"}
              accent={accent}
              debut={<Muet><PionJoueur joueur={joueur} coche={accent === "fait"} delai={(i * 0.3) % 1} /></Muet>}
              titre={joueur.pseudo}
              fin={
                <>
                  {statut}
                  {valeur !== undefined && valeur !== null && <b className="bp-liste-joueurs__valeur">{valeur}</b>}
                </>
              }
            />
          )}
        </li>
      ))}
    </ul>
  );
}

/** Le pseudo est écrit juste à côté : le pion ne le répète pas aux lecteurs d’écran. */
function Muet({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden="true" className="bp-liste-joueurs__pion">
      {children}
    </span>
  );
}
