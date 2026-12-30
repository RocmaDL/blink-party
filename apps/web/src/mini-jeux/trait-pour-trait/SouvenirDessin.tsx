"use client";

// Un dessin gardé en souvenir, revu après la partie (page /souvenirs/<jeton>) : la feuille, son mot et son auteur.
// N’a besoin ni de la partie, ni de la salle : tout est dans le souvenir. L’image à enregistrer : `pngSouvenirDessin`.
import { lireSouvenirDessin, type Souvenir } from "@blink/shared";
import { de } from "../../lib/format";
import { SouvenirSigne } from "../souvenir-signe";
import { TeleFeuille } from "./feuille";
import { pngDessin } from "./image";
import "./souvenir-dessin.css";

/** Le dessin, son mot et son auteur. Rien si les données ne sont pas celles d’un dessin. */
export function SouvenirDessin({ souvenir }: { souvenir: Souvenir }) {
  const dessin = lireSouvenirDessin(souvenir);
  if (!dessin) return null;
  const { auteur } = souvenir;
  return (
    <SouvenirSigne auteur={auteur} legende={<span className="tpt-souvenir__mot">{dessin.mot}</span>}>
      <div className="tpt-souvenir"><TeleFeuille traits={dessin.traits} etiquette={`${dessin.mot}, dessin ${de(auteur.pseudo)}${auteur.pseudo}`} /></div>
    </SouvenirSigne>
  );
}

/** Le même dessin en image PNG, à enregistrer ou à partager. Rejette si le téléphone ne sait pas la préparer. */
export async function pngSouvenirDessin(souvenir: Souvenir): Promise<Blob> {
  const dessin = lireSouvenirDessin(souvenir);
  if (!dessin) throw new Error("Ce souvenir n’est pas un dessin.");
  return pngDessin(dessin, souvenir.auteur.pseudo);
}
