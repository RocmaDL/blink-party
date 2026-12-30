import type { ComponentProps, ReactNode } from "react";
import { classes } from "../classes";
import { Icone } from "../icone/Icone";

export interface PropsInterrupteur extends Omit<ComponentProps<"button">, "children" | "onClick"> {
  /** Ce qu’il allume ou coupe : « Son de la télé ». */
  children: ReactNode;
  /** Allumé. */
  actif: boolean;
  /** Reçoit le nouvel état. */
  surChange: (actif: boolean) => void;
  /** Les deux états dits aux lecteurs d’écran, accordés avec le libellé : « activée », « passée ». */
  mots?: readonly [actif: string, coupe: string];
}

/** Allumer ou couper un réglage, tout de suite. Accepte aussi les attributs de `<button>` : `role="menuitemcheckbox"` dans un menu. */
export function Interrupteur({ children, actif, surChange, mots = ["activé", "coupé"], className, ...reste }: PropsInterrupteur) {
  return (
    <button type="button" role="switch" {...reste} className={classes("bp-interrupteur", className)} aria-checked={actif} onClick={() => surChange(!actif)}>
      <span>{children}</span>
      <span className="sr-only">{mots[actif ? 0 : 1]}</span>
      <span className="bp-interrupteur__course" aria-hidden="true">
        <span className="bp-interrupteur__paupiere"><Icone nom={actif ? "coche" : "croix"} /></span>
      </span>
    </button>
  );
}
