"use client";

// L’image d’un objet, au téléphone comme à la télé. Un fichier absent ou un réseau qui flanche ne montre jamais l’icône cassée
// du navigateur : son dessin au trait prend la place, à la même taille.

import { useState } from "react";
import type { IdObjet } from "@blink/shared";
import { IconeObjet } from "./index";

export function ImageObjet({ id, taille = 48 }: { id: IdObjet; taille?: number }) {
  const [absente, setAbsente] = useState<IdObjet | null>(null);
  if (absente === id) return <span className="image-objet"><IconeObjet id={id} taille={taille} /></span>;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- fichier local de 10 Ko, déjà à la bonne taille.
    <img
      // L’erreur peut arriver avant que React n’écoute : l’image déjà échouée se reconnaît à sa largeur nulle.
      ref={(img) => { if (img?.complete && img.naturalWidth === 0) setAbsente(id); }}
      className="image-objet"
      src={`/objets/${id}.webp`}
      alt=""
      width={taille}
      height={taille}
      decoding="async"
      draggable={false}
      onError={() => setAbsente(id)}
    />
  );
}
