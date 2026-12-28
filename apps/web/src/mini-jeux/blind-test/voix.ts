// La voix off du blind test : à l’annonce d’une catégorie ou à la révélation, jamais sur l’extrait à deviner. Le serveur choisit
// la réplique (`voix`) et laisse le temps de la dire avant la musique ; ici, on ne fait que la passer, une fois par étape.
import type { Replique } from "../../lib/voix-regles";

interface VueParlante {
  etape?: unknown;
  manche?: unknown;
  voix?: unknown;
}

const lire = (vue: unknown): VueParlante => (vue !== null && typeof vue === "object" ? vue : {});

/** Les répliques à dire à l’arrivée de `vue`, sachant que `avant` était à l’écran (`null` : télé rechargée, on se tait). */
export function voixBlind(vue: unknown, avant: unknown): Replique[] {
  if (avant === null || avant === undefined) return [];
  const v = lire(vue);
  const a = lire(avant);
  if (v.etape !== "annonce" && v.etape !== "revelation") return [];
  // La même étape, renvoyée (un joueur revient) : elle a déjà été dite.
  if (typeof v.voix !== "string" || (v.etape === a.etape && v.manche === a.manche)) return [];
  return [{ id: v.voix }];
}
