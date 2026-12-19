// Registre des mini-jeux côté web : identifiant du mini-jeu (celui du module serveur) → ses deux vues.
// Ajouter un mini-jeu : voir README.md dans ce dossier.

import type { ModuleMiniJeu } from "./types";
import { compteJuste } from "./compte-juste";
import { passagerClandestin } from "./passager-clandestin";

export const MINI_JEUX: Record<string, ModuleMiniJeu> = {
  "compte-juste": compteJuste,
  "passager-clandestin": passagerClandestin,
};

export function trouverMiniJeu(id: string): ModuleMiniJeu | null {
  return MINI_JEUX[id] ?? MINI_JEUX[id.replace(/_/g, "-")] ?? null;
}

export type { ModuleMiniJeu, PropsMiniJeuTele, PropsMiniJeuTelephone } from "./types";
