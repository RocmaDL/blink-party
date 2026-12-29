// Un souvenir (dessin, mème) revu après la partie : l’image, son auteur sur sa couleur, une légende. Commun aux mini-jeux qui en
// gardent. Se passe de la partie et de la salle : tout vient du souvenir.
import type { ReactNode } from "react";
import type { Souvenir } from "@blink/shared";
import "./souvenir-signe.css";

export function SouvenirSigne({ auteur, legende, children }: { auteur: Souvenir["auteur"]; legende?: ReactNode; children: ReactNode }) {
  return (
    <figure className="souvenir-signe" style={{ ["--joueur" as string]: `var(--j-${auteur.couleur})` }}>
      {children}
      <figcaption>
        <b>{auteur.pseudo}</b>
        {legende}
      </figcaption>
    </figure>
  );
}
