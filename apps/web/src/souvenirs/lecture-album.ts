// L’album de fin de partie : où le lire, quoi en dire, et le nom de chaque image enregistrée. Fonctions pures, sans React.
import type { AlbumSouvenirs, Souvenir } from "@blink/shared";
import { de, pluriel } from "../lib/format.ts";

export type LectureAlbum = { etat: "attente" } | { etat: "pret"; album: AlbumSouvenirs } | { etat: "introuvable" } | { etat: "panne" };

/** Hors du Wi-Fi de la télé, l’adresse ne répond jamais : au-delà, on le dit et on propose de réessayer. */
const ATTENTE_MS = 8000;

/** L’album d’une partie sur le serveur de jeu. Un jeton inconnu n’est pas une panne : on ne propose pas de réessayer. */
export async function lireAlbum(serveur: string, jeton: string, lire: typeof fetch = fetch): Promise<Exclude<LectureAlbum, { etat: "attente" }>> {
  try {
    const r = await lire(`${serveur}/souvenirs/${encodeURIComponent(jeton)}`, { cache: "no-store", signal: AbortSignal.timeout?.(ATTENTE_MS) }); // absent avant Safari 16 : on attend alors le navigateur
    if (r.status === 404) return { etat: "introuvable" };
    return r.ok ? { etat: "pret", album: (await r.json()) as AlbumSouvenirs } : { etat: "panne" };
  } catch {
    return { etat: "panne" };
  }
}

/** « 28 décembre 2026, 8 dessins et 12 mèmes ». La date ne se coupe pas. */
export function sousTitreAlbum(album: AlbumSouvenirs): string {
  const n = (genre: Souvenir["genre"]) => album.souvenirs.filter((s) => s.genre === genre).length;
  const [dessins, memes] = [n("dessin"), n("meme")];
  const quoi = [dessins > 0 && pluriel(dessins, "dessin", "dessins"), memes > 0 && pluriel(memes, "mème", "mèmes")].filter(Boolean).join(" et ");
  const jour = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" }).format(new Date(album.date)).replaceAll(" ", "\u00A0");
  return [jour, quoi].filter(Boolean).join(", ");
}

/** « blink-03-lea-chat-perche.png » : sans accent ni espace, tous les téléphones l’acceptent. */
export function nomDeFichier(s: Souvenir, rang: number): string {
  const propre = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return ["blink", String(rang + 1).padStart(2, "0"), propre(s.auteur.pseudo), propre(s.titre).slice(0, 40).replace(/-+$/, "")].filter(Boolean).join("-") + ".png";
}

/** Ce que c’est, pour un lecteur d’écran : « Dessin de Léa : chat perché ». */
export const decrireSouvenir = (s: Souvenir): string => `${s.genre === "dessin" ? "Dessin" : "Mème"} ${de(s.auteur.pseudo)}${s.auteur.pseudo}\u00A0: ${s.titre}`;
