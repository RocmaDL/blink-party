"use client";

// Mini-jeu « Blind test » : la télé joue un extrait, chacun écrit ce qu’il reconnaît sur son téléphone, le titre et l’artiste dans
// un seul champ. Le serveur décide de tout : on affiche la dernière `vue` reçue et on envoie des messages.
// Types de la vue et des messages : @blink/shared (mini-jeux/blind-test.ts).
//   tele.tsx, lecteur.ts : la scène, la lecture des extraits      telephone.tsx : le champ et les deux cases à remplir
//   textes.ts            : ce qui s’écrit, testable sans écran           voix.ts       : la voix off, entre deux extraits

import type { ModuleMiniJeu } from "../types";
import { Tele } from "./tele";
import { Telephone } from "./telephone";
import { musiqueBlind } from "./musique";
import { voixBlind } from "./voix";

/** Pendant un extrait, le jeu prend toute la télé : la catégorie, les indices et les joueurs se lisent de loin. */
function teleEntiere(vue: unknown): boolean {
  const etape = (vue as { etape?: unknown } | null)?.etape;
  return etape === "annonce" || etape === "ecoute" || etape === "revelation";
}

export const blindTest: ModuleMiniJeu = { Tele, Telephone, teleEntiere, voix: voixBlind, musique: musiqueBlind };
