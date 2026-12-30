import type { ReactNode } from "react";
import { de } from "../../lib/format";
import { lettresMoyennes } from "../classement/Classement";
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
  /** Ce qu’il y a à faire, en quelques mots : « Vise un joueur ». En `attente`, et sur la télé pour `tous`, c’est le texte principal. */
  consigne?: ReactNode;
  /** Télé, variante `tous` : ceux dont on attend la réponse. Leurs pions remplacent les points. À huit au plus. */
  joueurs?: readonly JoueurAffiche[];
  /** Avec `joueurs` : les identifiants de ceux qui ont répondu. Leur pion saute et prend une coche. */
  faits?: ReadonlySet<string>;
}

const espace = "\u00a0";

/** Dit à qui c’est de jouer, tout en haut de l’écran d’un mini-jeu : au téléphone, du début à la fin ; à la télé, quand un joueur joue seul. */
export function BandeauTour({ joueur, moi, variante = "tour", repondu, attendus, consigne, joueurs, faits }: PropsBandeauTour) {
  const cas = variante === "tour" && !joueur && !moi ? "attente" : variante;
  const sur = attendus ?? joueurs?.length ?? 0;
  const fait = repondu ?? joueurs?.filter((j) => j.id !== undefined && faits?.has(j.id)).length;
  const compte = cas === "tous" && fait !== undefined && sur > 0 ? { fait: Math.min(fait, sur), sur } : null;
  const complet = compte !== null && compte.fait >= compte.sur;
  // Sur la télé, quand tout le monde joue, une seule phrase en grand : ce qu’il y a à faire.
  const parConsigne = cas === "tous" && moi === undefined && Boolean(consigne) && !complet;
  const aMoi = moi === true && cas !== "attente";
  const nomme = cas === "tour" && !aMoi ? joueur : null;

  let titre: ReactNode;
  if (aMoi) titre = <>À toi{espace}!</>;
  else if (nomme) titre = <><span className="bp-bandeau-tour__avant">Au tour {de(nomme.pseudo)}</span><span className="bp-bandeau-tour__nom" style={{ ["--m" as string]: lettresMoyennes(nomme.pseudo) }}>{nomme.pseudo}</span></>;
  else if (cas === "attente") titre = consigne ?? (moi === undefined ? "La suite arrive" : "Regarde la télé");
  else if (complet) titre = "Tout le monde a répondu";
  else if (parConsigne) titre = <><span className="sr-only">Tout le monde joue. </span>{consigne}</>;
  else titre = moi === undefined ? "Tout le monde joue" : "On attend les autres";

  return (
    <div
      className={classes("bp-bandeau-tour", `bp-bandeau-tour--${cas}`, aMoi && "bp-bandeau-tour--moi")}
      style={nomme ? { ["--joueur" as string]: `var(--j-${nomme.couleur})` } : undefined}
    >
      {/* Remonté à chaque changement de joueur : c’est ce qui relance l’animation. Le reste ne bouge pas. */}
      <div className="bp-bandeau-tour__scene" key={`${cas}:${aMoi ? "moi" : (nomme?.id ?? nomme?.pseudo ?? "")}`}>
        <i className="bp-bandeau-tour__fond" aria-hidden="true" />
        {nomme && <span className="bp-bandeau-tour__pion" aria-hidden="true"><PionJoueur joueur={nomme} regard="droite" /></span>}
        <p className="bp-bandeau-tour__titre" role="status">{titre}</p>
        {consigne && cas !== "attente" && !parConsigne && !(complet && moi === undefined) && <p className="bp-bandeau-tour__consigne">{consigne}</p>}
        {compte && joueurs && (
          <div className="bp-bandeau-tour__equipe" aria-hidden="true">
            {joueurs.map((j, i) => {
              const oui = j.id !== undefined && (faits?.has(j.id) ?? false);
              return <span key={j.id ?? j.pseudo} className={oui ? "bp-bandeau-tour__pret" : undefined}><PionJoueur joueur={j} coche={oui} delai={(i * 0.37) % 1} regard={oui ? "bas" : "haut-gauche"} /></span>;
            })}
          </div>
        )}
        {compte && joueurs && <p className="sr-only">{compte.fait} sur {compte.sur} ont répondu</p>}
        {compte && !joueurs && (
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
