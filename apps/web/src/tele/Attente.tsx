import type { ReactNode } from "react";
import { EcranCentre } from "../composants";
import { Mira } from "../da";

/** Personne à l’écran, une seule chose à dire : Mira, ce qui se passe, et de quoi repartir. */
export function Attente({ titre, children, bas }: { titre: string; children?: ReactNode; bas?: ReactNode }) {
  return (
    <div className="tele-ecran attente-tele">
      <div className="bp-fond" aria-hidden="true"><i /><i /></div>
      <EcranCentre visuel={<Mira taille={380} />} titre={titre} bas={bas}>{children}</EcranCentre>
    </div>
  );
}
