"use client";

import { useState, type ReactNode } from "react";
import { classes } from "../classes";

export interface PropsCadreMedia {
  variante?: "image" | "libre";
  /** Adresse de l’image (variante `image`). */
  src?: string;
  /** Ce que montre l’image. Vide si le texte à côté le dit déjà. */
  alt?: string;
  /** Côté de l’image carrée, en pixels (variante `image`). */
  taille?: number;
  /** Ce qu’on voit si l’image ne se charge pas : un mot, ou un dessin. */
  repli?: ReactNode;
  /** Crédit ou légende, sous le cadre. */
  legende?: ReactNode;
  /** Une carte, une vidéo, un dessin (variante `libre`). */
  children?: ReactNode;
}

/** Cadre d’une image, d’une carte ou d’une vidéo : bords arrondis, bordure, légende. */
export function CadreMedia({ variante = "image", src, alt = "", taille = 360, repli = "Image indisponible", legende, children }: PropsCadreMedia) {
  const [enErreur, setEnErreur] = useState<string | null>(null);
  const image = variante === "image" && src !== undefined;
  return (
    <figure className={classes("bp-cadre-media", `bp-cadre-media--${variante}`)}>
      <div className="bp-cadre-media__cadre" style={variante === "image" ? { width: taille, height: taille } : undefined}>
        {image && enErreur !== src && (
          // eslint-disable-next-line @next/next/no-img-element -- images de jeux, souvent hébergées ailleurs, à taille fixe
          <img src={src} alt={alt} width={taille} height={taille} onError={() => setEnErreur(src)} />
        )}
        {image && enErreur === src && <span className="bp-cadre-media__repli">{repli}</span>}
        {variante === "libre" && children}
      </div>
      {legende && <figcaption className="bp-cadre-media__legende">{legende}</figcaption>}
    </figure>
  );
}
