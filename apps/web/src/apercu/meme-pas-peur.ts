// Vues d’exemple du mini-jeu « Mème pas peur » pour /apercu : un modèle animé, un modèle à trois textes, et les cas longs.
import type { EtatPublic, MancheMeme, SupportMeme, VueTeleMemePasPeur, VueTelephoneMemePasPeur, ZoneMeme } from "@blink/shared";
import { etatMiniJeu } from "./fixtures";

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
const TEXTES = ["Moi qui explique la télécommande", "à mon père"];
const TEXTES_LONGS = ["Quand tu relis enfin tous les messages du groupe de famille", "et que Mamie a répondu « OK » à une photo de 2014 👵🏻🎄"];

const MANCHE: MancheMeme = { numero: 2, titre: "Manche 2", format: "theme", theme: "Le repas de famille" };
const passage = { manche: MANCHE, passage: 2, passages: 6 };

export function vuesMemePasPeur() {
  const issue = { gagnant: true, departage: null };
  const fin = { finA: Date.now() + 38_000, dureeMs: 60_000 };
  const vote = { finA: Date.now() + 6_000, dureeMs: 9_000 };
  return {
    tele: {
      ecriture: {
        etape: "ecriture",
        manche: MANCHE,
        ...fin,
        modele: { support: MUR, textes: TEXTES, auteurId: "j3", points: 1010 },
        joueurs: ["j1", "j2", "j3", "j4", "j5", "j6"].map((joueurId, i) => ({ joueurId, pret: i % 3 === 0, total: [600, 250, 1010, 0, 505, 330][i] ?? 0 })),
        aCharger: [],
      },
      vote: { etape: "passage", mode: "vote", ...passage, meme: { support: MUR, textes: TEXTES_LONGS }, suivant: null, ...vote, votes: 4, attendus: 6, verdict: null },
      verdict: {
        etape: "passage",
        mode: "verdict",
        ...passage,
        meme: { support: LOCALE, textes: TEXTES_LONGS },
        suivant: null,
        finA: null,
        dureeMs: 9_000,
        votes: 6,
        attendus: 6,
        verdict: { auteurId: "j2", points: 410, votes: [{ joueurId: "j1", vote: "coeur" }, { joueurId: "j3", vote: "pour" }, { joueurId: "j4", vote: "pour" }, { joueurId: "j5", vote: "bof" }, { joueurId: "j6", vote: "contre" }] },
      },
      resultats: {
        etape: "resultats",
        meilleur: { support: MUR, textes: TEXTES, auteurId: "j3", points: 2020 },
        classement: [["j3", 4210], ["j1", 2875], ["j5", 1600], ["j2", 350], ["j6", 0], ["j4", 0]].map(([joueurId, score]) => ({ joueurId: String(joueurId), score: Number(score), memes: joueurId === "j4" ? 0 : 5, coeurs: 1 })),
        issue,
      },
    } satisfies Record<string, VueTeleMemePasPeur>,
    telephone: {
      ecriture: { etape: "ecriture", manche: MANCHE, ...fin, supports: [MUR], relances: 5, prochain: LOCALE, envoye: null, dernier: false },
      envoye: { etape: "ecriture", manche: MANCHE, ...fin, supports: [MUR, LOCALE], relances: 4, prochain: null, envoye: { choix: 0, textes: TEXTES_LONGS, secours: false }, dernier: false },
      vote: { etape: "vote", ...passage, ...vote, textes: TEXTES, alt: MUR.alt, mien: false, coeur: true, vote: "pour" },
      verdict: { etape: "verdict", ...passage, mien: true, vote: null, points: 330, gain: 330, total: 1330 },
    } satisfies Record<string, VueTelephoneMemePasPeur>,
  };
}

export function etatMemePasPeur(sous: "intro" | "jeu" | "resultats"): EtatPublic {
  const etat = etatMiniJeu(sous);
  return { ...etat, miniJeu: etat.miniJeu && { ...etat.miniJeu, id: "meme-pas-peur", nom: "Mème pas peur", regle: "Chacun son mème : pose un texte drôle, puis vote à l’aveugle sur ceux des autres." } };
}
