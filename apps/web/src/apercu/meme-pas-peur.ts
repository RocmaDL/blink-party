// Vues d’exemple du mini-jeu « Mème pas peur » pour /apercu : des modèles animés de toutes les formes, et les cas longs.
import type { EtatPublic, MancheMeme, MemeMontre, SupportMeme, VueTeleMemePasPeur, VueTelephoneMemePasPeur, ZoneMeme } from "@blink/shared";
import { etatMiniJeu } from "./fixtures";
import { etatTrait } from "./trait-pour-trait";

const zone = (nom: string, y: number, ancre: ZoneMeme["ancre"]): ZoneMeme => ({ nom, x: 3, y, l: 94, h: 31, max: 60, encre: "clair", ancre });
const secours = { src: "/mini-jeux/meme-pas-peur/baillement.webp", alt: "Un homme en robe de chambre bâille en s’étirant" };

const MUR: SupportMeme = {
  id: "304768047",
  alt: "Un homme explique quelque chose à un mur de briques",
  anime: true,
  src: "https://i.imgflip.com/51g8j3.mp4",
  largeur: 640,
  hauteur: 360,
  zones: [zone("En haut", 3, "haut"), zone("En bas", 66, "bas")],
  credit: "imgflip.com",
  secours,
};
const LOCALE: SupportMeme = { ...MUR, id: "baillement", alt: secours.alt, anime: false, src: secours.src, largeur: 1200, hauteur: 800, credit: null, secours: null };
/** Un autre modèle animé : son fichier chez Imgflip, sa taille, ce qu’on y voit. */
const anime = (id: string, fichier: string, largeur: number, hauteur: number, alt: string): SupportMeme => ({ ...MUR, id, alt, src: `https://i.imgflip.com/${fichier}`, largeur, hauteur });
const TEXTES = ["Moi qui explique la télécommande", "à mon père"];
const TEXTES_LONGS = ["Quand tu relis enfin tous les messages du groupe de famille", "et que Mamie a répondu « OK » à une photo de 2014 👵🏻🎄"];

/** Une manche à dix : large, carré, haut, et deux textes au plus long. */
const DIX: MemeMontre[] = [
  { support: MUR, textes: TEXTES },
  { support: anime("222516354", "3ohapu.mp4", 360, 360, "Un jeune homme fait un signe de la main et disparaît d’un coup"), textes: ["Moi dès qu’on demande", "qui fait la vaisselle"] },
  { support: LOCALE, textes: TEXTES_LONGS },
  { support: anime("499084427", "89540b.mp4", 960, 1198, "Un homme chauve fixe la caméra sans cligner des yeux"), textes: ["Mon chien", "quand j’ouvre le fromage"] },
  { support: anime("324040475", "5cxb8b.mp4", 400, 224, "Un ogre vert court à toute vitesse dans la forêt"), textes: ["Il reste une part de bûche", ""] },
  { support: anime("386198399", "6dxklb.mp4", 426, 212, "Un homme en costume cherche autour de lui dans un salon, sans comprendre"), textes: ["Moi dans la cuisine", "Pourquoi je suis venu ?"] },
  { support: anime("666646391", "b0wjnb.mp4", 498, 492, "Un homme tient une assiette de salade, puis tout explose derrière lui"), textes: ["« C’est à peine relevé »", "La sauce en question"] },
  { support: anime("345987437", "5pzpm5.mp4", 638, 342, "Un homme moustachu rit, puis fond en larmes"), textes: ["J’ai perdu au premier tour", "Je le prends très bien"] },
  { support: LOCALE, textes: ["Le réveil du lundi", "après les fêtes"] },
  { support: MUR, textes: ["Mon oncle", "et sa théorie sur la Lune"] },
];
const signer = (memes: readonly MemeMontre[]) => memes.map((m, i) => ({ ...m, auteurId: `j${i + 1}`, coeurs: [1, 3, 0, 0, 1, 2, 0, 1, 1, 1][i] ?? 0, points: [650, 1100, 300, 150, 700, 850, 250, 600, 500, 450][i] ?? 0 }));

const MANCHE: MancheMeme = { numero: 2, manches: 2, titre: "Manche 2", essai: false, format: "theme", theme: "Le repas de famille" };
const ESSAI: MancheMeme = { numero: 1, manches: 1, titre: "Essai", essai: true, format: "hasard", theme: null };
const passage = { manche: MANCHE, passage: 2, passages: 6 };

export function vuesMemePasPeur() {
  const issue = { gagnant: true, departage: null };
  const fin = { finA: Date.now() + 98_000, dureeMs: 120_000 };
  const vote = { finA: Date.now() + 48_000, dureeMs: 60_000 };
  /** Les dernières secondes : le compte à rebours se montre. */
  const presque = { finA: Date.now() + 7_000, dureeMs: 60_000 };
  return {
    tele: {
      ecriture: {
        etape: "ecriture",
        manche: MANCHE,
        ...fin,
        modele: { support: MUR, textes: TEXTES, auteurId: "j3", points: 1010 },
        joueurs: ["j1", "j2", "j3", "j4", "j5", "j6"].map((joueurId, i) => ({ joueurId, pret: i % 3 === 0, total: [600, 250, 1010, 0, 505, 330][i] ?? 0 })),
        attendus: 6,
        aCharger: [],
      },
      essai: { etape: "ecriture", manche: ESSAI, ...fin, modele: { support: LOCALE, textes: TEXTES, auteurId: null, points: 0 }, joueurs: ["j1", "j2", "j3", "j4"].map((joueurId, i) => ({ joueurId, pret: i === 0, total: 0 })), attendus: 4, aCharger: [] },
      lecture: { etape: "passage", mode: "lecture", ...passage, meme: DIX[1] as MemeMontre, suivant: null, finA: null, dureeMs: 0, votes: 0, attendus: 6, verdict: null },
      vote: { etape: "passage", mode: "vote", ...passage, meme: { support: MUR, textes: TEXTES_LONGS }, suivant: null, ...presque, votes: 4, attendus: 6, verdict: null },
      verdict: {
        etape: "passage",
        mode: "verdict",
        ...passage,
        meme: { support: LOCALE, textes: TEXTES_LONGS },
        suivant: null,
        finA: null,
        dureeMs: 60_000,
        votes: 6,
        attendus: 6,
        verdict: { votes: { pour: 3, bof: 2, contre: 0 }, points: 400 },
      },
      coeur3: { etape: "coeur", manche: { ...MANCHE, numero: 1, titre: "Manche 1" }, ...vote, memes: DIX.slice(0, 3), votes: 1, attendus: 3 },
      coeur10: { etape: "coeur", manche: MANCHE, ...presque, memes: DIX, votes: 5, attendus: 10 },
      auteurs5: { etape: "auteurs", manche: MANCHE, memes: signer(DIX.slice(0, 5)) },
      auteurs10: { etape: "auteurs", manche: MANCHE, memes: signer(DIX) },
      resultats: {
        etape: "resultats",
        meilleur: { support: MUR, textes: TEXTES, auteurId: "j3", coeurs: 3, points: 1100 },
        classement: [["j3", 1950], ["j1", 1500], ["j5", 1150], ["j2", 350], ["j6", 200], ["j4", 0]].map(([joueurId, score]) => ({ joueurId: String(joueurId), score: Number(score), memes: joueurId === "j4" ? 0 : 2, coeurs: 1 })),
        issue,
      },
    } satisfies Record<string, VueTeleMemePasPeur>,
    telephone: {
      ecriture: { etape: "ecriture", manche: MANCHE, ...fin, supports: [MUR], relances: 5, prochain: LOCALE, envoye: null, brouillon: null },
      essai: { etape: "ecriture", manche: ESSAI, ...fin, supports: [LOCALE], relances: 0, prochain: null, envoye: null, brouillon: null },
      envoye: { etape: "ecriture", manche: MANCHE, ...fin, supports: [MUR, LOCALE], relances: 4, prochain: null, envoye: { choix: 0, textes: TEXTES_LONGS, secours: false }, brouillon: null },
      lecture: { etape: "lecture", ...passage, mien: true },
      vote: { etape: "vote", ...passage, ...vote, textes: TEXTES, alt: MUR.alt, mien: false, vote: null },
      vote_mien: { etape: "vote", ...passage, ...presque, textes: TEXTES, alt: MUR.alt, mien: true, vote: "pour" },
      verdict: { etape: "verdict", ...passage, mien: true, vote: "bof", points: 330 },
      coeur: { etape: "coeur", manche: MANCHE, ...presque, memes: DIX.map((m, i) => ({ ...m, mien: i === 0 })), choix: null },
      coeur_donne: { etape: "coeur", manche: MANCHE, ...vote, memes: DIX.map((m, i) => ({ ...m, mien: i === 0 })), choix: 2 },
      auteurs: { etape: "auteurs", manche: MANCHE, mien: { coeurs: 2, points: 850 }, total: 1500 },
      resultats: { etape: "resultats", rang: 2, score: 1500, memes: 2, coeurs: 3, issue },
    } satisfies Record<string, VueTelephoneMemePasPeur>,
  };
}

export function etatMemePasPeur(sous: "intro" | "jeu" | "resultats", aDix = false): EtatPublic {
  const etat = aDix ? etatTrait(10, sous) : etatMiniJeu(sous);
  return { ...etat, miniJeu: etat.miniJeu && { ...etat.miniJeu, id: "meme-pas-peur", nom: "Mème pas peur", regle: "Chacun son mème : pose un texte drôle, vote à l’aveugle, puis donne ton coup de cœur." } };
}
