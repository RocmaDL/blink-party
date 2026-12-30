import type { ComponentProps, ReactNode } from "react";
import { classes } from "../classes";
import { Icone } from "../icone/Icone";

export interface PropsBouton extends Omit<ComponentProps<"button">, "children"> {
  /** Le verbe de l’action : « Envoyer », « Valider mon épingle ». */
  children: ReactNode;
  variante?: "principal" | "secondaire" | "blink";
  /** `grand` : 68 px. `moyen` : 58 px. `compact` : 52 px, dans une ligne. `carre` : 58 × 58 px, un seul signe. */
  taille?: "grand" | "moyen" | "compact" | "carre";
  /** Prend toute la largeur. */
  large?: boolean;
  /** `attente` : la réponse du serveur n’est pas arrivée. `fait` : c’est envoyé. Les deux bloquent l’appui. */
  etat?: "repos" | "attente" | "fait";
  /** Icône avant le texte. */
  icone?: ReactNode;
  /** L’écran n’attend que lui : il cligne deux fois, puis se tait. Un seul par écran. */
  appelle?: boolean;
}

/** Bouton d’action. Accepte aussi tous les attributs de `<button>`. */
export function Bouton({ children, variante = "principal", taille = "grand", large = false, etat = "repos", icone, appelle = false, className, disabled, type = "button", ...reste }: PropsBouton) {
  return (
    <button
      {...reste}
      type={type}
      disabled={disabled || etat !== "repos"}
      aria-busy={etat === "attente" || undefined}
      className={classes(
        "bp-bouton",
        variante !== "principal" && `bp-bouton--${variante}`,
        taille !== "grand" && `bp-bouton--${taille}`,
        large && "bp-bouton--large",
        etat === "fait" && "bp-bouton--fait",
        appelle && "bp-bouton--appelle",
        className,
      )}
    >
      {etat === "fait" ? <Icone nom="coche" /> : icone}
      {children}
      {etat === "attente" && (
        <span className="bp-bouton__points" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      )}
    </button>
  );
}
