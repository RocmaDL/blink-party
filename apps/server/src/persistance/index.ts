import type { Persistance } from "./interface.js";
import { PersistanceMemoire } from "./memoire.js";

export type { Persistance, ProfilAppareil, ResumePartie } from "./interface.js";
export { PersistanceMemoire } from "./memoire.js";

/** Prisma si DATABASE_URL est définie, sinon mémoire (le serveur démarre quand même, sans historique durable). */
export async function creerPersistance(urlBase: string | undefined): Promise<Persistance> {
  if (!urlBase) return new PersistanceMemoire();
  const { PersistancePrisma } = await import("./prisma.js");
  return new PersistancePrisma(urlBase);
}
