"use client";

// Mini-jeu « Grand quiz » : dix questions à quatre réponses, une seule juste ; le plus rapide marque le plus.
// Le serveur décide de tout : on affiche la dernière `vue` reçue et on envoie des messages. Le web n’importe aucune question.
// Types de la vue et des messages : @blink/shared (mini-jeux/grand-quiz.ts).
//   tele.tsx       : la question, la révélation, le tableau final      telephone.tsx : les quatre réponses à toucher
//   carte-pays.tsx : la carte du monde de la question « Carte »        textes.ts     : ce qui s’écrit des deux côtés

import type { ModuleMiniJeu } from "../types";
import { Tele } from "./tele";
import { Telephone } from "./telephone";

/** Pendant le jeu, le bandeau du tour prend la place du nom du mini-jeu : la carte et les quatre réponses ont la hauteur. */
function teleEntiere(vue: unknown): boolean {
  const etape = (vue as { etape?: unknown } | null)?.etape;
  return etape === "annonce" || etape === "question" || etape === "revelation" || etape === "resultats";
}

export const grandQuiz: ModuleMiniJeu = { Tele, Telephone, teleEntiere };
