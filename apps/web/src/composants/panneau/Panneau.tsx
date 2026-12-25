import { useId, type ComponentProps, type ReactNode } from "react";
import { classes } from "../classes";

export interface PropsPanneau extends Omit<ComponentProps<"section">, "title"> {
  /** Titre affiché en haut ; il nomme aussi le panneau pour les lecteurs d’écran. */
  titre?: string;
  variante?: "releve" | "nuit" | "contour";
  /** Marges intérieures réduites. */
  serre?: boolean;
  children: ReactNode;
}

/** Cadre qui regroupe des éléments. Accepte aussi les attributs de `<section>`. */
export function Panneau({ titre, variante = "releve", serre = false, className, children, ...reste }: PropsPanneau) {
  const id = useId();
  return (
    <section {...reste} aria-labelledby={titre ? id : reste["aria-labelledby"]} className={classes("bp-panneau", variante !== "releve" && `bp-panneau--${variante}`, serre && "bp-panneau--serre", className)}>
      {titre && (
        <p className="bp-panneau__titre" id={id} role="heading" aria-level={2}>
          {titre}
        </p>
      )}
      {children}
    </section>
  );
}
