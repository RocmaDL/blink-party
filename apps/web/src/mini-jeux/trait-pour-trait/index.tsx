"use client";

// Mini-jeu « Trait pour trait » : l’un dessine au doigt sur son téléphone, la télé trace en direct, les autres écrivent le mot.
// Le serveur décide de tout : on affiche la dernière `vue` reçue et on envoie des messages.
// Types de la vue et des messages : @blink/shared (mini-jeux/trait-pour-trait.ts).
//   tele.tsx, feuille.tsx, sillon.tsx : la scène, le dessin en direct, les cases où tombent les lettres
//   telephone.tsx, outils.tsx         : choisir, dessiner, deviner ; les outils du dessinateur
//   crayon.ts, expediteur.ts          : le doigt, puis la file d’envoi      toile.ts, lecteur.ts : la peinture, la lecture
//   logique.ts, voix.ts               : ce qui se teste sans écran          entiere.ts : la télé en pleine hauteur
//   SouvenirDessin.tsx, image.ts      : un dessin revu après la partie, et son image à enregistrer

import type { ModuleMiniJeu } from "../types";
import { Tele } from "./tele";
import { Telephone } from "./telephone";

export const traitPourTrait: ModuleMiniJeu = { Tele, Telephone };
