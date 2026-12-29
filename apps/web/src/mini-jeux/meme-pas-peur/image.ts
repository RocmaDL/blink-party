// Un mème en image PNG : le modèle, ses textes posés dessus comme à la télé, et le nom de son auteur.
import type { DonneesMeme, SupportMeme } from "@blink/shared";
import { insecables } from "../../lib/format";
import { finirPng, jeton, LARGEUR_PNG, PIED_PNG, preparerPng } from "../souvenir-image";
import { couper, INTERLIGNE, tailleTexte } from "./texte";

/** Au-delà, l’image de secours du jeu prend la place du modèle. */
const PATIENCE_MS = 8_000;

type Fond = { source: CanvasImageSource; largeur: number; hauteur: number };

function chargerImage(src: string): Promise<Fond> {
  return new Promise((ok, non) => {
    const image = new Image();
    // Sans cet accord, le navigateur refuse de rendre une image où figure celle d’un autre site.
    image.crossOrigin = "anonymous";
    image.onload = () => ok({ source: image, largeur: image.naturalWidth, hauteur: image.naturalHeight });
    image.onerror = () => non(new Error("Image introuvable."));
    image.src = src;
  });
}

/** La première image d’une animation. */
function chargerVideo(src: string): Promise<Fond> {
  return new Promise((ok, non) => {
    const video = document.createElement("video");
    video.crossOrigin = "anonymous";
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.onseeked = () => ok({ source: video, largeur: video.videoWidth, hauteur: video.videoHeight });
    // Safari ne dessine rien tant que la lecture n’a pas bougé : on avance d’un cheveu.
    video.onloadeddata = () => {
      video.currentTime = 0.1;
    };
    video.onerror = () => non(new Error("Animation introuvable."));
    video.src = src;
    video.load();
  });
}

async function chargerFond(support: SupportMeme, image: string): Promise<{ fond: Fond | null; secours: boolean }> {
  const delai = new Promise<never>((_, non) => setTimeout(() => non(new Error("Trop long.")), PATIENCE_MS));
  try {
    return { fond: await Promise.race([support.anime ? chargerVideo(image) : chargerImage(image), delai]), secours: false };
  } catch {
    const fond = support.secours ? await chargerImage(support.secours.src).catch(() => null) : null;
    return { fond, secours: true };
  }
}

/** Le mème en PNG. `image` : l’adresse du modèle, de préférence sur le serveur de jeu ; à défaut, celle d’origine. */
export async function pngMeme({ support, textes }: DonneesMeme, auteur: string, image = support.src): Promise<Blob> {
  const rapport = support.largeur / support.hauteur;
  const { toile, dessin } = await preparerPng(LARGEUR_PNG / rapport);
  const [l, h] = [toile.width, toile.height - PIED_PNG];
  const { fond, secours } = await chargerFond(support, image);
  dessin.fillStyle = jeton("--c-rue");
  dessin.fillRect(0, 0, l, h);
  if (fond) {
    // Comme `object-fit: cover` : le modèle remplit le cadre ; l’image de secours, d’une autre forme, se recadre.
    const echelle = Math.max(l / fond.largeur, h / fond.hauteur);
    const [fl, fh] = [fond.largeur * echelle, fond.hauteur * echelle];
    dessin.drawImage(fond.source, (l - fl) * 0.5, (h - fh) * (secours ? 0.3 : 0.5), fl, fh);
  }
  dessin.textAlign = "center";
  dessin.textBaseline = "alphabetic";
  dessin.lineJoin = "round";
  support.zones.forEach((zone, i) => {
    const texte = insecables(textes[i] ?? "");
    if (!texte) return;
    const taille = (tailleTexte(texte, zone, rapport) / 100) * l;
    dessin.font = `800 ${taille}px ${jeton("--police-texte")}`;
    const lignes = couper(texte, (zone.l / 100) * l, (t) => dessin.measureText(t).width);
    const pas = taille * INTERLIGNE;
    const [hautZone, hautTexte] = [(zone.h / 100) * h, lignes.length * pas];
    const haut = (zone.y / 100) * h + (zone.ancre === "haut" ? 0 : zone.ancre === "bas" ? hautZone - hautTexte : (hautZone - hautTexte) / 2);
    const x = ((zone.x + zone.l / 2) / 100) * l;
    const clair = secours || zone.encre === "clair";
    lignes.forEach((ligne, n) => {
      const y = haut + n * pas + taille * 0.88;
      if (clair) {
        dessin.lineWidth = taille * 0.2;
        dessin.strokeStyle = jeton("--c-rue");
        dessin.strokeText(ligne, x, y);
      }
      dessin.fillStyle = clair ? jeton("--c-lampe") : jeton("--c-rue");
      dessin.fillText(ligne, x, y);
    });
  });
  return finirPng(toile, dessin, `Mème de ${auteur}`);
}
