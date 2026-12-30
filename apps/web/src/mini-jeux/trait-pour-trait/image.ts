// Un dessin en image PNG : la feuille telle que la salle l’a vue, son mot et le nom de son auteur.
import type { DonneesDessin } from "@blink/shared";
import { finirPng, jeton, LARGEUR_PNG, preparerPng } from "../souvenir-image";
import { lireTraits, PAPIER } from "./palette";
import { Toile } from "./toile";

export async function pngDessin({ mot, traits }: DonneesDessin, auteur: string): Promise<Blob> {
  const { toile, dessin } = await preparerPng(LARGEUR_PNG);
  dessin.fillStyle = jeton(PAPIER);
  dessin.fillRect(0, 0, LARGEUR_PNG, LARGEUR_PNG);
  // La même peinture qu’à la télé : la feuille est peinte à part, puis collée sur le papier.
  const [fond, pointe] = [document.createElement("canvas"), document.createElement("canvas")];
  const feuille = new Toile(fond, pointe);
  feuille.dimensionner(LARGEUR_PNG);
  feuille.tout(lireTraits(traits));
  dessin.drawImage(fond, 0, 0);
  return finirPng(toile, dessin, `${mot}, par ${auteur}`);
}
