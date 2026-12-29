"use client";

// Écrans web du mini-jeu « Balade ministère » (créé par « npm run nouveau-mini-jeu »).
// Télé : tele.tsx (vidéo : lecteur.tsx). Téléphone : telephone.tsx. La carte des deux : carte.tsx, dessinée par dessin.ts à partir des
// données de donnees/ (fabriquées et contrôlées par outils/balade-carte). Les gestes : lib/gestes-carte.ts.
// Le serveur décide de tout : on affiche la dernière `vue` reçue, aucun score n’est calculé ici.

import type { ModuleMiniJeu } from "../types";
import { Tele } from "./tele";
import { Telephone } from "./telephone";

export const baladeMystere: ModuleMiniJeu = { Tele, Telephone };
