// Les vrais écrans web d’un mini-jeu, rendus en texte par `react-dom/server` : de quoi vérifier ce que lisent les
// joueurs sans navigateur. Les effets ne tournent pas (ni son, ni vidéo) : le navigateur s’en charge
// (scripts/mini-jeu/navigateur.mjs).
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { EtatHoteLocal } from "../../src/mini-jeux/hote-local.js";
import type { PartieEssai } from "./partie-essai.js";

const WEB = join(dirname(fileURLToPath(import.meta.url)), "../../../web/src");

export interface Ecrans {
  Tele: ComponentType<Record<string, unknown>>;
  Telephone: ComponentType<Record<string, unknown>>;
}

/** Dossier React du jeu, s’il en a un (un jeu en iframe n’en a pas). */
export function dossierEcrans(id: string): string | null {
  const dossier = join(WEB, "mini-jeux", id);
  return existsSync(join(dossier, "index.tsx")) ? dossier : null;
}

export async function chargerEcrans(id: string): Promise<Ecrans | null> {
  const dossier = dossierEcrans(id);
  if (!dossier) return null;
  // Adresse calculée : les fichiers .tsx du site ont leur propre vérification de types (apps/web/tsconfig.json).
  const module = (await import(pathToFileURL(join(dossier, "index.tsx")).href)) as Record<string, unknown>;
  const trouve = Object.values(module).find((v): v is Ecrans => !!v && typeof v === "object" && "Tele" in v && "Telephone" in v);
  if (!trouve) throw new Error(`apps/web/src/mini-jeux/${id}/index.tsx n’exporte pas de module { Tele, Telephone }`);
  return trouve;
}

/** Joueur arrivé pendant ce mini-jeu : il est dans la partie, pas dans le mini-jeu. Aucun écran ne doit l’attendre. */
export const ARRIVE_EN_RETARD = { id: "retard", pseudo: "Zoé-Retard", astre: "fusee", couleur: "rose", humain: true, connecte: true, parti: false };

/** Le plus petit `EtatPublic` utile aux écrans d’un mini-jeu. */
function etatPublic(partie: PartieEssai): Record<string, unknown> {
  const e: EtatHoteLocal = partie.etat;
  const d = partie.module.declaration;
  const sousPhase = e.sousPhase === "termine" ? "resultats" : e.sousPhase;
  return {
    phase: "mini_jeu",
    sousPhase,
    phaseFinA: e.finA,
    maintenantServeur: partie.maintenant,
    miniJeu: { id: d.id, nom: d.nom.fr, regle: d.regleEnUnePhrase.fr, numero: 1, sousPhase },
    joueurs: [...e.joueurs, ARRIVE_EN_RETARD].map((j, i) => ({
      id: j.id, pseudo: j.pseudo, astre: j.astre, couleur: j.couleur, estBot: !j.humain, connecte: j.connecte,
      position: null, pieces: 0, blinks: 0, nbObjets: 0, rang: i + 1, effets: [], aAgi: false, tourArrivee: 1,
    })),
  };
}

export function rendreHtml(ecrans: Ecrans, cible: string, vue: unknown, partie: PartieEssai): string {
  const etat = etatPublic(partie);
  const commun = { vue, etat, maintenant: () => partie.maintenant, envoyer: () => undefined };
  if (cible === "tele") return renderToStaticMarkup(createElement(ecrans.Tele, commun));
  const joueur = (etat["joueurs"] as { id: string }[]).find((j) => j.id === cible);
  return renderToStaticMarkup(createElement(ecrans.Telephone, { ...commun, joueur, prive: { joueurId: cible } }));
}

/** Texte lu à l’écran : balises et contenu masqué aux lecteurs d’écran retirés, entités décodées. */
export function texteDe(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/g, " ")
    .replace(/<[^>]+>/g, "\u0001")
    .replace(/&nbsp;|&#xa0;|&#160;/gi, "\u00A0")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, "\"")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .split("\u0001")
    .map((t) => t.replace(/[ \n\t]+/g, " "))
    .filter((t) => t.trim() !== "")
    .join("\n");
}
