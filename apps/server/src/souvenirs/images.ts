// Images de fond des mèmes, gardées par le serveur : la page des souvenirs les montre encore si Imgflip les retire, et peut
// en faire une image à télécharger (une image d’un autre site l’interdit au navigateur). Chaque image est téléchargée une
// seule fois, la première fois qu’on en a besoin.
//
// Liste blanche : seuls les modèles de « Mème pas peur » (meme-pas-peur-modeles.ts), et seulement depuis i.imgflip.com.
// 2 Mo au plus, 5 s au plus, aucune redirection. Un échec se journalise et ne gêne jamais la partie.
import type { Souvenir } from "@blink/shared";
import { MODELES, type ModeleMeme } from "../mini-jeux/meme-pas-peur-modeles.js";
import type { ImageFond, Persistance } from "../persistance/interface.js";

const HOTE = "i.imgflip.com";
export const IMAGE_MAX_OCTETS = 2 * 1024 * 1024;
const DELAI_MS = 5000;
/** Après un échec, on ne redemande pas la même image avant ce délai. */
const PAUSE_APRES_ECHEC_MS = 60_000;
const TYPES: Readonly<Record<string, string>> = { jpg: "image/jpeg", png: "image/png", mp4: "video/mp4" };

const PAR_ID: ReadonlyMap<string, ModeleMeme> = new Map(MODELES.map((m) => [m.id, m]));
const PAR_FICHIER: ReadonlyMap<string, ModeleMeme> = new Map(MODELES.map((m) => [m.fichier, m]));

/** Le strict nécessaire de `fetch`, remplaçable dans les essais. */
export type Telecharger = (adresse: string, options: RequestInit) => Promise<Response>;

export class ImagesFond {
  private readonly enCours = new Map<string, Promise<ImageFond | null>>();
  private readonly echecs = new Map<string, number>();

  /** Sans `telecharger`, seules les images déjà gardées sont servies : aucun accès à Internet. */
  constructor(
    private readonly persistance: Pick<Persistance, "imageFond" | "enregistrerImageFond">,
    private readonly telecharger: Telecharger | null,
    private readonly maintenant: () => number = Date.now,
  ) {}

  /** L’image du modèle `id` (numéro Imgflip), gardée ou téléchargée ; `null` si elle est inconnue ou introuvable. */
  lire(id: string): Promise<ImageFond | null> {
    const modele = PAR_ID.get(id);
    if (!modele) return Promise.resolve(null);
    // Deux demandes en même temps ne font qu’un téléchargement.
    const deja = this.enCours.get(id);
    if (deja) return deja;
    const tache = this.chercher(modele).finally(() => this.enCours.delete(id));
    this.enCours.set(id, tache);
    return tache;
  }

  /** Va chercher les images dont ces souvenirs auront besoin, l’une après l’autre, sans que personne n’attende. */
  async prechauffer(souvenirs: readonly Souvenir[]): Promise<void> {
    for (const id of new Set(souvenirs.flatMap((s) => (s.genre === "meme" ? modelesCites(s.donnees) : [])))) await this.lire(id);
  }

  private async chercher(modele: ModeleMeme): Promise<ImageFond | null> {
    try {
      const gardee = await this.persistance.imageFond(modele.id);
      if (gardee) return gardee;
    } catch (e) {
      console.error(`[souvenirs] image ${modele.id} illisible en base :`, e);
    }
    const echecA = this.echecs.get(modele.id);
    if (!this.telecharger || (echecA !== undefined && this.maintenant() - echecA < PAUSE_APRES_ECHEC_MS)) return null;
    let image: ImageFond;
    try {
      image = await recuperer(this.telecharger, modele.fichier);
      this.echecs.delete(modele.id);
    } catch (e) {
      this.echecs.set(modele.id, this.maintenant());
      console.warn(`[souvenirs] image ${modele.id} non récupérée : ${e instanceof Error ? e.message : String(e)}`);
      return null;
    }
    await this.persistance.enregistrerImageFond(modele.id, image).catch((e) => console.error(`[souvenirs] image ${modele.id} non gardée :`, e));
    return image;
  }
}

/**
 * Modèles cités dans les données d’un mème, quelle que soit leur forme : par l’adresse Imgflip de l’image
 * (`https://i.imgflip.com/<fichier>`) ou par celle du serveur (`/souvenirs/image/<id>`).
 */
export function modelesCites(donnees: unknown): string[] {
  const texte = JSON.stringify(donnees) ?? "";
  const ids = new Set<string>();
  for (const [, fichier] of texte.matchAll(/i\.imgflip\.com\/(\w+\.\w+)/g)) {
    const modele = PAR_FICHIER.get(fichier as string);
    if (modele) ids.add(modele.id);
  }
  for (const [, id] of texte.matchAll(/\/souvenirs\/image\/(\d+)/g)) if (PAR_ID.has(id as string)) ids.add(id as string);
  return [...ids];
}

async function recuperer(telecharger: Telecharger, fichier: string): Promise<ImageFond> {
  const adresse = new URL(`https://${HOTE}/${fichier}`);
  const type = TYPES[fichier.split(".").pop() ?? ""];
  if (adresse.host !== HOTE || !type) throw new Error(`adresse refusée (${fichier})`);
  const rep = await telecharger(adresse.href, { redirect: "error", signal: AbortSignal.timeout(DELAI_MS) });
  if (!rep.ok || !rep.body) throw new Error(`réponse ${rep.status}`);
  const recu = rep.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  if (recu !== type) {
    await rep.body.cancel();
    throw new Error(`type ${recu ?? "absent"} au lieu de ${type}`);
  }
  // La taille se compte à la réception : l’en-tête `content-length` peut manquer ou mentir.
  const morceaux: Uint8Array[] = [];
  let taille = 0;
  const lecteur = rep.body.getReader();
  for (;;) {
    const { done, value } = await lecteur.read();
    if (done) break;
    taille += value.byteLength;
    if (taille > IMAGE_MAX_OCTETS) {
      await lecteur.cancel();
      throw new Error(`plus de ${IMAGE_MAX_OCTETS} octets`);
    }
    morceaux.push(value);
  }
  if (taille === 0) throw new Error("image vide");
  return { type, contenu: new Uint8Array(Buffer.concat(morceaux)) };
}
