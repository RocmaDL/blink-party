import type { ReactNode } from "react";
import { classes } from "../classes";
import { Icone } from "../icone/Icone";

export interface OptionChoix<T extends string | number> {
  valeur: T;
  libelle: ReactNode;
  /** Précision sous le libellé. */
  detail?: ReactNode;
  desactivee?: boolean;
}

export interface PropsChoix<T extends string | number> {
  /** Ce qu’on choisit, pour les lecteurs d’écran : « Durée ». */
  etiquette: string;
  /** Deux à six options ; huit au plus pour les vignettes. */
  options: readonly OptionChoix<T>[];
  /** L’option choisie, ou `null`. */
  valeur: T | null;
  /** Reçoit la valeur touchée. */
  surChoix: (valeur: T) => void;
  variante?: "rangee" | "cartes" | "reponses" | "vignettes";
  /** Nombre de colonnes. Par défaut : toutes sur une rangée, deux pour les cartes et les vignettes, une pour les réponses. */
  colonnes?: number;
  /** La réponse est partie : le choix reste visible, on ne peut plus en changer. */
  verrouille?: boolean;
  /** Vignettes : `couvrir` remplit la touche quitte à rogner l’image ; `contenir` la montre en entier (un drapeau carré). */
  remplir?: "couvrir" | "contenir";
}

const LETTRES = "ABCDEF";

/** Une réponse à prendre parmi quelques-unes. */
export function Choix<T extends string | number>({ etiquette, options, valeur, surChoix, variante = "rangee", colonnes, verrouille = false, remplir = "couvrir" }: PropsChoix<T>) {
  const n = colonnes ?? (variante === "rangee" ? options.length : variante === "reponses" ? 1 : 2);
  const choisie = options.findIndex((o) => o.valeur === valeur);
  // Sur une seule rangée, la couleur ne saute pas d’une option à l’autre : elle glisse.
  const glisse = variante === "rangee" && n === options.length;
  return (
    <div
      className={classes("bp-choix", `bp-choix--${variante}`, glisse && "bp-choix--glisse", verrouille && "bp-choix--verrouille", remplir === "contenir" && "bp-choix--contenir")}
      role="group"
      aria-label={etiquette}
      style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, ["--n" as string]: n, ["--i" as string]: choisie }}
    >
      {glisse && choisie >= 0 && <i className="bp-choix__curseur" aria-hidden="true" />}
      {options.map((o, i) => (
        <button key={o.valeur} type="button" className="bp-choix__option" aria-pressed={valeur === o.valeur} disabled={o.desactivee || verrouille} onClick={() => surChoix(o.valeur)}>
          {variante === "reponses" && (
            <span className="bp-choix__lettre" aria-hidden="true">
              {LETTRES[i]}
            </span>
          )}
          <span className="bp-choix__texte">
            <span>{o.libelle}</span>
            {o.detail && <small>{o.detail}</small>}
          </span>
          {i === choisie && <span className="bp-choix__coche" aria-hidden="true"><Icone nom="coche" /></span>}
        </button>
      ))}
    </div>
  );
}
