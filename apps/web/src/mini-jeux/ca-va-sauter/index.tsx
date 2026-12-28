"use client";

// Mini-jeu « Ça va sauter » : une bombe passe de joueur en joueur ; un mot avec ses lettres, vite, ou elle saute. Une seule vie.
// Le serveur décide de tout : on affiche la dernière `vue` reçue et on envoie des messages.
// Types de la vue et des messages : @blink/shared (mini-jeux/ca-va-sauter.ts).
//   tele.tsx, bombe.tsx, tele-decor.tsx : le cercle, la bombe, la folie palier par palier, l’explosion
//   telephone.tsx : le clavier, qui ne quitte pas l’écran, et le souffle des éliminés
//   logique.ts    : la frappe, les paliers de tension, les places : tout ce qui se teste sans écran
//   palier.ts     : le palier, tenu d’une vue à l’autre        son-bombe.ts : les sons (fichiers d’outils/son)
//   voix.ts       : ce que dit la voix off (registre)          entiere.ts   : la télé en pleine hauteur

import type { ModuleMiniJeu } from "../types";
import { Tele } from "./tele";
import { Telephone } from "./telephone";

export const caVaSauter: ModuleMiniJeu = { Tele, Telephone };
