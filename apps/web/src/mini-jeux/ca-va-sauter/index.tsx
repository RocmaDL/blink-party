"use client";

// Mini-jeu « Ça va sauter » : une bombe passe de joueur en joueur ; un mot avec ses lettres, vite, ou elle saute.
// Le serveur décide de tout : on affiche la dernière `vue` reçue et on envoie des messages.
// Types de la vue et des messages : @blink/shared (mini-jeux/ca-va-sauter.ts).
//   tele.tsx, bombe.tsx   : le cercle, la bombe, l’explosion      son-bombe.ts : tic-tac et explosion synthétisés
//   telephone.tsx         : l’attente et le tour                  composants/clavier : le clavier AZERTY, sans aucun champ
//   logique.ts            : ce qui se teste sans écran            entiere.ts   : la télé en pleine hauteur

import type { ModuleMiniJeu } from "../types";
import { Tele } from "./tele";
import { Telephone } from "./telephone";

export const caVaSauter: ModuleMiniJeu = { Tele, Telephone };
