// Un souvenir (dessin, mème) revu après la partie : l’image, puis qui l’a faite, en grand. Commun aux mini-jeux qui en gardent.
// Se passe de la partie et de la salle : tout vient du souvenir. La couleur de l’auteur est celle de la page (souvenirs/Album.tsx).
import type { ReactNode } from "react";
import type { Souvenir } from "@blink/shared";
import "./souvenir-signe.css";

export function SouvenirSigne({ auteur, legende, children }: { auteur: Souvenir["auteur"]; legende?: ReactNode; children: ReactNode }) {
  return (
    <figure className="souvenir-signe">
      {children}
      <figcaption>
        <b>{auteur.pseudo}</b>
        {legende}
      </figcaption>
    </figure>
  );
}
