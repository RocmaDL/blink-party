// Souvenirs de la partie : les dessins et les mèmes que les mini-jeux rendent dans `ResultatMiniJeu.souvenirs`. Le moteur
// les vérifie et les confie à l’écouteur, qui les enregistre ; l’état ne garde que leur nombre et le jeton de l’album
// (`GET /souvenirs/<jeton>`), montré au podium. Un souvenir refusé est journalisé, jamais une raison d’arrêter la partie.
import { randomBytes } from "node:crypto";
import { COULEURS, type Souvenir } from "@blink/shared";
import { tailleJson } from "../mini-jeux/schema.js";
import type { Partie } from "./partie.js";

export const SOUVENIR_MAX_OCTETS = 64 * 1024;
export const SOUVENIRS_MAX = 200;
const TEXTE_MAX = 200;

/** Des souvenirs à ajouter à l’album d’une partie. */
export interface SouvenirsPartie {
  partieId: string;
  code: string;
  jeton: string;
  souvenirs: Souvenir[];
}

/** Album vide. Son jeton est tiré au hasard (128 bits) : qui ne l’a pas ne peut pas deviner l’adresse de la page. */
export function nouvelAlbum(): { jeton: string; nombre: number } {
  return { jeton: randomBytes(16).toString("base64url"), nombre: 0 };
}

/** Le souvenir réduit à ses champs connus, ou la raison de son refus. */
function verifierSouvenir(brut: unknown): Souvenir | string {
  if (!brut || typeof brut !== "object") return "ce n’est pas un objet";
  const { genre, titre, auteur, coeurs, donnees } = brut as Partial<Souvenir>;
  if (genre !== "dessin" && genre !== "meme") return "genre inconnu";
  if (typeof titre !== "string" || titre.trim() === "" || titre.length > TEXTE_MAX) return "titre absent ou trop long";
  if (!auteur || typeof auteur.pseudo !== "string" || auteur.pseudo.length > TEXTE_MAX || !Object.hasOwn(COULEURS, auteur.couleur)) return "auteur invalide";
  if (coeurs !== undefined && (!Number.isInteger(coeurs) || coeurs < 0)) return "coeurs : entier positif attendu";
  const souvenir: Souvenir = {
    genre,
    titre,
    auteur: { pseudo: auteur.pseudo, couleur: auteur.couleur },
    ...(coeurs === undefined ? {} : { coeurs }),
    donnees: donnees ?? null,
  };
  const taille = tailleJson(souvenir);
  if (taille === null) return "non sérialisable en JSON";
  if (taille > SOUVENIR_MAX_OCTETS) return `trop gros (${taille} octets, ${SOUVENIR_MAX_OCTETS} au plus)`;
  // Copie : le mini-jeu peut réutiliser ses objets après `terminer`.
  return JSON.parse(JSON.stringify(souvenir)) as Souvenir;
}

/** Garde les souvenirs rendus par un mini-jeu : 64 Ko au plus chacun, 200 au plus par partie. Ne lève jamais d’exception. */
export function garderSouvenirs(p: Partie, bruts: unknown): void {
  if (bruts === undefined || bruts === null) return;
  const s = p.s;
  const refuser = (raison: string): void => console.error(`[souvenirs] souvenir refusé (salle ${s.code}, mini-jeu ${s.miniJeu?.id ?? "?"}) : ${raison}.`);
  try {
    if (!Array.isArray(bruts)) {
      refuser("une liste est attendue");
      return;
    }
    const album = (s.souvenirs ??= nouvelAlbum());
    const gardes: Souvenir[] = [];
    for (const brut of bruts) {
      if (album.nombre + gardes.length >= SOUVENIRS_MAX) {
        refuser(`l’album est plein (${SOUVENIRS_MAX})`);
        break;
      }
      const v = verifierSouvenir(brut);
      if (typeof v === "string") refuser(v);
      else gardes.push(v);
    }
    if (gardes.length === 0) return;
    album.nombre += gardes.length;
    p.ecouteur.souvenirs?.({ partieId: s.partieId, code: s.code, jeton: album.jeton, souvenirs: gardes });
  } catch (e) {
    console.error(`[souvenirs] souvenirs perdus (salle ${s.code}) :`, e);
  }
}

/** Des souvenirs n’ont pas pu être enregistrés : on ne les promet plus. Album vide, plus de QR code au podium. */
export function oublierSouvenirs(p: Partie, perdus: SouvenirsPartie): void {
  const album = p.s.souvenirs;
  if (album?.jeton === perdus.jeton) album.nombre = Math.max(0, album.nombre - perdus.souvenirs.length);
}

/** Album montré au podium, s’il y a quelque chose à y voir. */
export function souvenirsPublics(p: Partie): { jeton: string; nombre: number } | null {
  const album = p.s.souvenirs;
  return p.s.phase === "podium" && album && album.nombre > 0 ? { jeton: album.jeton, nombre: album.nombre } : null;
}
