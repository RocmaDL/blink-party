// Routes HTTP de l’album de fin de partie :
//   GET /souvenirs/<jeton>     les souvenirs d’une partie (`AlbumSouvenirs`) ; 404 si le jeton est inconnu ;
//   GET /souvenirs/image/<id>  l’image de fond d’un mème, `id` étant le numéro du modèle ; 404 si elle manque.
// Le jeton (128 bits tirés au hasard) est la seule clé : il n’est montré qu’au podium.
import type { Persistance } from "../persistance/interface.js";
import type { ImagesFond } from "./images.js";

export interface RequeteSouvenirs {
  params: Record<string, string | undefined>;
  headers: Record<string, string | string[] | undefined>;
}
export interface ReponseSouvenirs {
  setHeader(nom: string, valeur: string): void;
  status(code: number): ReponseSouvenirs;
  end(corps?: Uint8Array): void;
  json(corps: unknown): void;
}

const FORME_JETON = /^[A-Za-z0-9_-]{22}$/;
const FORME_ID = /^\d{1,20}$/;

export async function repondreAlbum(persistance: Persistance, req: RequeteSouvenirs, res: ReponseSouvenirs): Promise<void> {
  res.setHeader("Cache-Control", "no-store");
  const jeton = req.params["jeton"] ?? "";
  try {
    const album = FORME_JETON.test(jeton) ? await persistance.album(jeton) : null;
    if (album) res.json(album);
    else res.status(404).json({ erreur: "Cet album n’existe pas." });
  } catch (e) {
    console.error("[souvenirs] lecture de l’album :", e);
    res.status(503).json({ erreur: "L’album ne répond pas. Réessaie dans un instant." });
  }
}

export async function repondreImage(images: ImagesFond, req: RequeteSouvenirs, res: ReponseSouvenirs): Promise<void> {
  const id = req.params["id"] ?? "";
  const image = FORME_ID.test(id) ? await images.lire(id).catch(() => null) : null;
  if (!image) {
    res.setHeader("Cache-Control", "no-store");
    res.status(404).json({ erreur: "Cette image n’est pas disponible." });
    return;
  }
  const { contenu, type } = image;
  res.setHeader("Content-Type", type);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  res.setHeader("Accept-Ranges", "bytes");
  // Safari ne lit une vidéo que si le serveur sait en donner un morceau.
  const portion = lirePortion(req.headers["range"], contenu.byteLength);
  if (portion === "impossible") {
    res.setHeader("Content-Range", `bytes */${contenu.byteLength}`);
    res.status(416).end();
    return;
  }
  const [debut, fin] = portion ?? [0, contenu.byteLength - 1];
  if (portion) {
    res.setHeader("Content-Range", `bytes ${debut}-${fin}/${contenu.byteLength}`);
    res.status(206);
  }
  const corps = contenu.subarray(debut, fin + 1);
  res.setHeader("Content-Length", String(corps.byteLength));
  res.end(corps);
}

/** Portion demandée (`Range: bytes=0-1`), `null` pour toute l’image, « impossible » si elle est hors de l’image. */
export function lirePortion(entete: string | string[] | undefined, taille: number): [number, number] | null | "impossible" {
  const m = typeof entete === "string" ? /^bytes=(\d*)-(\d*)$/.exec(entete.trim()) : null;
  if (!m || (m[1] === "" && m[2] === "")) return null; // absent, ou plusieurs portions : toute l’image
  const debut = m[1] === "" ? Math.max(0, taille - Number(m[2])) : Number(m[1]);
  const fin = m[1] === "" || m[2] === "" ? taille - 1 : Math.min(Number(m[2]), taille - 1);
  return debut > fin || debut >= taille ? "impossible" : [debut, fin];
}
