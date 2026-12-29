"use client";

// L’album de fin de partie, sans serveur : le dessin d’exemple et deux mèmes aux images du site.
import { encoderPoints, type AlbumSouvenirs, type DonneesDessin, type DonneesMeme } from "@blink/shared";
import { DESSIN_EXEMPLE } from "../mini-jeux/trait-pour-trait/dessin-exemple";
import { PagesAlbum } from "../souvenirs/Album";

const dessin = (mot: string): DonneesDessin => ({ mot, trouves: 3, traits: DESSIN_EXEMPLE.map((t) => ({ ...t, points: encoderPoints(t.points) })) });
const zone = (nom: string, y: number, ancre: "haut" | "bas") => ({ nom, x: 3, y, l: 94, h: 31, max: 60, encre: "clair" as const, ancre });
const meme = (...textes: string[]): DonneesMeme => ({
  support: { id: "baillement", alt: "Un homme en robe de chambre bâille en s’étirant", anime: false, src: "/mini-jeux/meme-pas-peur/baillement.webp", largeur: 1200, hauteur: 800, zones: [zone("En haut", 3, "haut"), zone("En bas", 66, "bas")], credit: null, secours: null },
  textes,
});

const ALBUM: AlbumSouvenirs = {
  code: "K7PX",
  date: new Date(2026, 11, 28, 22, 30).getTime(),
  souvenirs: [
    { id: "1", genre: "dessin", titre: "radis à anneau", auteur: { pseudo: "Léa", couleur: "mandarine" }, donnees: dessin("radis à anneau") },
    { id: "2", genre: "meme", titre: "Quand tu relis le groupe de famille", auteur: { pseudo: "Maximilienne", couleur: "tomate" }, coeurs: 3, donnees: meme("Quand tu relis enfin tous les messages du groupe de famille", "et que Mamie a répondu «\u00A0OK\u00A0» à une photo de 2014") },
    { id: "3", genre: "dessin", titre: "machine à pop-corn", auteur: { pseudo: "Tante Odette", couleur: "lilas" }, donnees: dessin("machine à pop-corn") },
    { id: "4", genre: "meme", titre: "Le lundi", auteur: { pseudo: "Tom", couleur: "ciel" }, donnees: meme("Le lundi", "à 8 h 02") },
  ],
};

export const ApercuSouvenirs = ({ vide }: { vide: boolean }) => <PagesAlbum album={vide ? { ...ALBUM, souvenirs: [] } : ALBUM} serveur="" />;
