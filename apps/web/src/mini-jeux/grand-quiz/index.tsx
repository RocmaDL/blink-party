"use client";

// Mini-jeu « Grand quiz » : dix questions à quatre réponses, une seule juste ; le plus rapide marque le plus.
// Le serveur décide de tout : on affiche la dernière `vue` reçue et on envoie des messages. Le web n’importe aucune question.
// Types de la vue et des messages : @blink/shared (mini-jeux/grand-quiz.ts).
//   tele.tsx       : la question, la révélation, le tableau final      telephone.tsx : les quatre réponses à toucher
//   carte-pays.tsx : la carte du monde de la question « Carte »        textes.ts     : ce qui s’écrit des deux côtés
//   entiere.ts     : quand le jeu prend toute la télé (lu par le registre avant le chargement du module)

import type { ModuleMiniJeu } from "../types";
import { Tele } from "./tele";
import { Telephone } from "./telephone";

export const grandQuiz: ModuleMiniJeu = { Tele, Telephone };
