"use client";

// Mini-jeu « Ça va sauter » : une bombe passe de joueur en joueur ; un mot avec ses lettres, vite, ou elle saute. Une seule vie.
// Le serveur décide de tout : on affiche la dernière `vue` reçue et on envoie des messages.
// Types de la vue et des messages : @blink/shared (mini-jeux/ca-va-sauter.ts).
//   tele.tsx, bombe.tsx, tele-decor.tsx, explosion.tsx : la file, la bombe, la folie palier par palier, l’explosion
//   telephone.tsx : le clavier, qui ne quitte pas l’écran, et le souffle des éliminés
//   logique.ts    : la frappe, les paliers de tension, les places : tout ce qui se teste sans écran
//   pouls.tsx     : ce que l’image fait au rythme du son         son-bombe.ts, son-telephone.ts : les sons
//   entiere.ts    : la télé en pleine hauteur

import type { ModuleMiniJeu } from "../types";
import { Tele } from "./tele";
import { Telephone } from "./telephone";

export const caVaSauter: ModuleMiniJeu = { Tele, Telephone };
