import type { ReactNode } from "react";
import { de } from "../../lib/format";
import { classes } from "../classes";
import { PionJoueur } from "../pion-joueur/PionJoueur";
import type { JoueurAffiche } from "../types";

export interface PropsBandeauTour {
  /** Celui qui joue, pour la variante `tour`. Absent : le bandeau dit d’attendre. */
  joueur?: JoueurAffiche | null;
  /** Au téléphone seulement : est-ce à ce téléphone de jouer ? Vrai, il dit « À toi ! ». Sur la télé, ne rien passer. */
  moi?: boolean;
  variante?: "tour" | "tous" | "attente";
  /** Variante `tous` : combien ont déjà répondu. */
  repondu?: number;
  /** Variante `tous` : combien de réponses on attend. */
  attendus?: number;
  /** Ce qu’il y a à faire, en quelques mots : « Vise un joueur ». En `attente`, c’est le texte principal. */
  consigne?: ReactNode;
}

const espace = "\u00a0";

/** Dit à qui c’est de jouer. À poser tout en haut de l’écran d’un mini-jeu, télé et téléphone, du début à la fin. */
export function BandeauTour({ joueur, moi, variante = "tour", repondu, attendus, consigne }: PropsBandeauTour) {
  const cas = variante === "tour" && !joueur && !moi ? "attente" : variante;
  const compte = cas === "tous" && repondu !== undefined && attendus !== undefined && attendus > 0 ? { fait: Math.min(repondu, attendus), sur: attendus } : null;
  const aMoi = moi === true && cas !== "attente";
  const nomme = cas === "tour" && !aMoi ? joueur : null;

  let titre: ReactNode;
  if (aMoi) titre = <>À toi{espace}!</>;
  else if (nomme) titre = <><span className="bp-bandeau-tour__avant">Au tour {de(nomme.pseudo)}</span><span className="bp-bandeau-tour__nom">{nomme.pseudo}</span></>;
  else if (cas === "attente") titre = consigne ?? (moi === undefined ? "La suite arrive" : "Regarde la télé");
  else if (compte && compte.fait >= compte.sur) titre = "Tout le monde a répondu";
  else titre = moi === undefined ? "Tout le monde joue" : "On attend les autres";

  return (
    <div
      className={classes("bp-bandeau-tour", `bp-bandeau-tour--${cas}`, aMoi && "bp-bandeau-tour--moi")}
      style={nomme ? { ["--joueur" as string]: `var(--j-${nomme.couleur})` } : undefined}
    >
      {/* Remonté à chaque changement de joueur : c’est ce qui relance l’animation. Le reste ne bouge pas. */}
      <div className="bp-bandeau-tour__scene" key={`${cas}:${aMoi ? "moi" : (nomme?.id ?? nomme?.pseudo ?? "")}`}>
        <i className="bp-bandeau-tour__fond" aria-hidden="true" />
        {nomme && <span className="bp-bandeau-tour__pion" aria-hidden="true"><PionJoueur joueur={nomme} /></span>}
        <p className="bp-bandeau-tour__titre" role="status">{titre}</p>
        {consigne && cas !== "attente" && <p className="bp-bandeau-tour__consigne">{consigne}</p>}
        {compte && (
          <p className="bp-bandeau-tour__compte">
            {/* Au complet, le titre le dit et s’allonge : les points lui laissent la place. */}
            {compte.fait < compte.sur && (
              <span className="bp-bandeau-tour__points" aria-hidden="true">
                {Array.from({ length: compte.sur }, (_, i) => <i key={i} className={i < compte.fait ? "bp-bandeau-tour__point--fait" : undefined} />)}
              </span>
            )}
            <span><b>{compte.fait}</b> sur {compte.sur}</span>
            <span className="sr-only"> ont répondu</span>
          </p>
        )}
      </div>
    </div>
  );
}
