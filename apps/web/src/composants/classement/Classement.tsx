import type { ReactNode } from "react";
import type { IssueMiniJeu } from "@blink/shared";
import { classes } from "../classes";
import { PionJoueur } from "../pion-joueur/PionJoueur";
import type { JoueurAffiche } from "../types";

export interface LigneClassement {
  joueur: JoueurAffiche;
  /** Ce qui explique le rang : « 118 (écart 11) ». */
  detail?: ReactNode;
  /** Le score. */
  valeur?: ReactNode;
}

export interface PropsClassement {
  /** Du premier au dernier, dans l’ordre donné par le serveur. */
  lignes: LigneClassement[];
  /** Nom de la liste pour les lecteurs d’écran. */
  etiquette?: string;
  /** Écrit après chaque score : « pts ». */
  unite?: string;
  /** Identifiant du joueur à encadrer : le sien, sur son téléphone. */
  moi?: string;
  variante?: "insere" | "ecran";
  /** `issue` de la vue des résultats : personne en avant si personne n’a marqué, et ce qui départage une égalité. */
  issue?: IssueMiniJeu;
  /** Ligne au-dessus du classement (variante `ecran`) : le thème, le catalogue. */
  surtitre?: ReactNode;
  /** Ligne sous le classement (variante `ecran`). */
  note?: ReactNode;
}

/** Délais d’arrivée irréguliers (DESIGN.md § 8), du dernier au premier : on découvre le gagnant à la fin. */
const DELAIS = [0, 150, 330, 480, 690, 840, 1010, 1180];

/** Classement final d’un mini-jeu. Les rangées arrivent du dernier au premier. */
export function Classement({ lignes, etiquette = "Classement du clin d’œil", unite, moi, variante = "insere", issue, surtitre, note }: PropsClassement) {
  /** Largeur du plus long score : les détails restent alignés d’une ligne à l’autre. */
  const chiffres = Math.max(0, ...lignes.map(({ valeur }) => (typeof valeur === "number" || typeof valeur === "string" ? String(valeur).length : 0)));
  const liste = (
    <ol className="bp-classement" aria-label={etiquette} style={{ ["--chiffres" as string]: chiffres }}>
      {lignes.map(({ joueur, detail, valeur }, i) => (
        <li
          key={joueur.id ?? joueur.pseudo}
          className={classes("bp-classement__ligne", i === 0 && issue?.gagnant !== false && "bp-classement__ligne--premier", moi !== undefined && moi === joueur.id && "bp-classement__ligne--moi")}
          style={{ animationDelay: `${DELAIS[Math.min(lignes.length - 1 - i, DELAIS.length - 1)]}ms`, ["--joueur" as string]: `var(--j-${joueur.couleur})` }}
        >
          <span className="bp-classement__rang">{i + 1}</span>
          <span className="bp-classement__pion" aria-hidden="true">
            <PionJoueur joueur={joueur} delai={(i * 0.3) % 1} />
          </span>
          <span className="bp-classement__nom">{joueur.pseudo}</span>
          {detail !== undefined && detail !== null && <span className="bp-classement__detail">{detail}</span>}
          {valeur !== undefined && valeur !== null && (
            <span className="bp-classement__valeur">
              <span className="bp-classement__nombre">{valeur}</span>
              {unite && <small>{`\u00a0${unite}`}</small>}
            </span>
          )}
        </li>
      ))}
    </ol>
  );
  const departage = issue?.departage && <p className="bp-classement__departage">{issue.departage}</p>;
  if (variante === "insere") return departage ? <div className="bp-classement-insere">{liste}{departage}</div> : liste;
  return (
    <div className="bp-classement-ecran">
      {surtitre && <p className="bp-classement-ecran__surtitre">{surtitre}</p>}
      {liste}
      {departage}
      {note && <p className="bp-classement-ecran__note">{note}</p>}
    </div>
  );
}
