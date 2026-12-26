/**
 * L’appareil peut-il afficher le plateau en 3D ? Et que dire quand il ne le peut pas.
 *
 * Le moteur (Godot 4.8, export web sans fils d’exécution) demande WebGL 2, et un WebAssembly qui connaît les calculs
 * groupés (SIMD) et les exceptions. Le contrôle se fait avant de télécharger quoi que ce soit : une télé trop ancienne
 * n’attend pas trente mégaoctets pour l’apprendre.
 */

export type CodePanne =
  | "webgl2" // pas de WebGL 2, ou carte graphique refusée par le navigateur
  | "navigateur" // WebAssembly absent ou trop ancien
  | "memoire" // plus de mémoire pendant le chargement
  | "contexte-perdu" // la carte graphique a lâché trois fois en cinq minutes, ou n’est pas revenue
  | "moteur"; // toute autre panne du moteur

export const NIVEAUX_IMAGE = ["auto", "haute", "moyenne", "basse"] as const;
export type NiveauImage = (typeof NIVEAUX_IMAGE)[number];

/** Deux modules WebAssembly minuscules : le navigateur les accepte seulement s’il connaît la fonction. */
const SIMD = [0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11];
const EXCEPTIONS = [0, 97, 115, 109, 1, 0, 0, 0, 1, 4, 1, 96, 0, 0, 3, 2, 1, 0, 10, 8, 1, 6, 0, 6, 64, 25, 11, 11];

/** Ce que le contrôle demande au navigateur (remplacé dans les tests). */
export interface Navigateur {
  webgl2(): boolean;
  wasm(octets: number[]): boolean;
  /** La carte graphique vient de lâcher dans cet onglet. */
  panneRecente(): boolean;
}

/** Heures des dernières pannes, notées par le shell HTML de l’export (apps/plateau-godot/web/shell.html, partie 5). */
const CLE_PANNES = "blink.plateau.pannes";
const PANNE_RECENTE_MS = 240_000;

const NAVIGATEUR: Navigateur = {
  webgl2() {
    if (typeof document === "undefined") return true; // rendu côté serveur : le navigateur dira
    if (typeof WebGL2RenderingContext === "undefined") return false;
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext(); // la place est rendue tout de suite au plateau
    return gl !== null;
  },
  wasm: (octets) => typeof WebAssembly === "object" && WebAssembly.validate(new Uint8Array(octets)),
  panneRecente() {
    try {
      const pannes: unknown = JSON.parse(window.sessionStorage.getItem(CLE_PANNES) ?? "[]");
      return Array.isArray(pannes) && pannes.some((t) => typeof t === "number" && Date.now() - t < PANNE_RECENTE_MS);
    } catch {
      return false; // stockage refusé ou illisible
    }
  },
};

/** Sans WebGL 2 juste après une panne, l’appareil n’est pas en cause : le shell redemande la carte jusqu’à son retour. */
export function controlerAppareil(nav: Navigateur = NAVIGATEUR): CodePanne | null {
  if (!nav.wasm(SIMD) || !nav.wasm(EXCEPTIONS)) return "navigateur";
  return nav.webgl2() || nav.panneRecente() ? null : "webgl2";
}

/** Code reçu du shell HTML de l’export (`erreur.code`) ; tout ce qui est inconnu est une panne du moteur. */
export function lireCodePanne(v: unknown): CodePanne {
  return v === "webgl2" || v === "navigateur" || v === "memoire" || v === "contexte-perdu" ? v : "moteur";
}

export interface TextePanne {
  titre: string;
  /** Ce que les joueurs peuvent faire, en une phrase. */
  conseil: string;
}

/** La carte graphique tarde à revenir ; le shell de l’export continue de la redemander. Recharger la page lève le refus de Chrome. */
export const TEXTE_REPRISE: TextePanne = { titre: "Le plateau redémarre", conseil: "La partie continue sur les téléphones. Le plateau revient bientôt tout seul. Pour aller plus vite, recharge la page." };

export function texteDePanne(code: CodePanne): TextePanne {
  switch (code) {
    case "webgl2":
    case "navigateur":
      return { titre: "Cet écran ne peut pas afficher le plateau", conseil: "La partie continue sur les téléphones. Pour voir le plateau, ouvre cette page dans un navigateur à jour, sur un ordinateur branché à la télé." };
    case "memoire":
      return { titre: "Cet écran manque de mémoire", conseil: "La partie continue sur les téléphones. Ferme les autres applications de la télé, puis recharge la page." };
    case "contexte-perdu":
      return { titre: "Le plateau s’est arrêté", conseil: "La partie continue sur les téléphones. Recharge la page pour réessayer." };
    case "moteur":
      return { titre: "Le plateau n’a pas démarré", conseil: "La partie continue sur les téléphones. Recharge la page pour réessayer." };
  }
}

export function lireNiveau(v: string | null): NiveauImage {
  return NIVEAUX_IMAGE.find((n) => n === v) ?? "auto";
}

export function niveauSuivant(n: NiveauImage): NiveauImage {
  return NIVEAUX_IMAGE[(NIVEAUX_IMAGE.indexOf(n) + 1) % NIVEAUX_IMAGE.length] ?? "auto";
}

export const NOM_NIVEAU: Record<NiveauImage, string> = { auto: "automatique", haute: "haute", moyenne: "moyenne", basse: "basse" };

const CLE_NIVEAU = "blink.qualite.choix.v1";

/** Réglage à la main : `?qualite=` dans l’adresse (retenu pour les fois suivantes), sinon le dernier choix fait ici. */
export function niveauChoisi(): NiveauImage {
  if (typeof window === "undefined") return "auto"; // rendu côté serveur
  const demande = new URLSearchParams(window.location.search).get("qualite");
  if (demande !== null) {
    const n = lireNiveau(demande);
    retenirNiveau(n);
    return n;
  }
  try {
    return lireNiveau(window.localStorage.getItem(CLE_NIVEAU));
  } catch {
    return "auto"; // stockage refusé
  }
}

export function retenirNiveau(n: NiveauImage): void {
  try {
    window.localStorage.setItem(CLE_NIVEAU, n);
  } catch {
    // stockage refusé : le choix vaut pour cette page seulement
  }
}
