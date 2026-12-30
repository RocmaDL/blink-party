"use client";

// Un mème gardé en souvenir, revu après la partie (page /souvenirs/<jeton>) : le modèle animé, ses textes, son auteur et ses cœurs.
// N’a besoin ni de la partie, ni de la salle : tout est dans le souvenir. L’image à enregistrer : `pngSouvenirMeme`.
import { lireSouvenirMeme, modeleDuMeme, type Souvenir } from "@blink/shared";
import { pluriel } from "../../lib/format";
import { SouvenirSigne } from "../souvenir-signe";
import { DessinCoeur } from "./dessins";
import { pngMeme } from "./image";
import { MemeSeul } from "./meme";
import "./souvenir-meme.css";

export interface PropsSouvenirMeme {
  souvenir: Souvenir;
  /** Adresse du modèle sur le serveur de jeu : `<serveur>/souvenirs/image/<modeleDuSouvenir(souvenir)>`. Sans elle, l’adresse d’origine. */
  image?: string;
  /** Une vignette d’album : la première image, sans l’animation. */
  fige?: boolean;
}

/** Numéro du modèle à demander au serveur de jeu, ou `null` : l’image est déjà sur le site, ne pas passer `image`. */
export function modeleDuSouvenir(souvenir: Souvenir): string | null {
  const meme = lireSouvenirMeme(souvenir);
  return meme && modeleDuMeme(meme);
}

/** Le mème, son auteur et ses cœurs. Rien si les données ne sont pas celles d’un mème. */
export function SouvenirMeme({ souvenir, image, fige }: PropsSouvenirMeme) {
  const meme = lireSouvenirMeme(souvenir);
  if (!meme) return null;
  const { auteur, coeurs = 0 } = souvenir;
  return (
    <SouvenirSigne auteur={auteur} legende={coeurs > 0 && <span className="mpp-souvenir__coeurs"><span className="sr-only">{pluriel(coeurs, "coup de cœur", "coups de cœur")}</span>{Array.from({ length: coeurs }, (_, i) => <DessinCoeur key={i} />)}</span>}>
      <div className="mpp-souvenir__image" style={{ aspectRatio: `${meme.support.largeur} / ${meme.support.hauteur}` }}>
        <MemeSeul meme={image ? { ...meme, support: { ...meme.support, src: image } } : meme} fige={fige} />
      </div>
    </SouvenirSigne>
  );
}

/** Le même mème en image PNG, à enregistrer ou à partager. Rejette si le téléphone ne sait pas la préparer. */
export async function pngSouvenirMeme(souvenir: Souvenir, image?: string): Promise<Blob> {
  const meme = lireSouvenirMeme(souvenir);
  if (!meme) throw new Error("Ce souvenir n’est pas un mème.");
  return pngMeme(meme, souvenir.auteur.pseudo, image);
}
