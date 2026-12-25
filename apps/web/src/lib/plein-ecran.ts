import { estNavigateurIntegre } from "./navigateur-integre.ts";

/** Plateformes distinguées pour proposer le plein écran ou l’installation. */
export type Plateforme =
  | "ios-safari"
  | "ios-autre"
  | "android-chrome"
  | "android-samsung"
  | "android-firefox"
  | "integre"
  | "bureau";

export const PLATEFORMES: readonly Plateforme[] = [
  "ios-safari",
  "ios-autre",
  "android-chrome",
  "android-samsung",
  "android-firefox",
  "integre",
  "bureau",
];

export function estPlateforme(v: unknown): v is Plateforme {
  return typeof v === "string" && (PLATEFORMES as readonly string[]).includes(v);
}

export type IndicesAppareil = {
  /** `navigator.maxTouchPoints` : sert à reconnaître un iPad qui se présente comme un Mac. */
  pointsTactiles?: number;
};

/** Déduit la plateforme de la chaîne `userAgent`. */
export function detecterPlateforme(ua: string, indices: IndicesAppareil = {}): Plateforme {
  const iPadMac = /Macintosh/.test(ua) && (indices.pointsTactiles ?? 0) > 1;
  const ios = /iPhone|iPad|iPod/.test(ua) || iPadMac;
  if (estNavigateurIntegre(ua)) return "integre";
  if (ios) {
    // Un navigateur intégré iOS n’annonce pas « Safari/ » dans son userAgent.
    if (/CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo|Brave/.test(ua)) return "ios-autre";
    if (!/Safari\//.test(ua)) return "integre";
    return "ios-safari";
  }
  if (/Android/.test(ua)) {
    if (/SamsungBrowser/.test(ua)) return "android-samsung";
    if (/Firefox\//.test(ua)) return "android-firefox";
    return "android-chrome";
  }
  return "bureau";
}

/** Vrai si l’application tourne déjà installée (plein écran, standalone ou iOS « écran d’accueil »). */
export function estInstallee(indices: { modeAffichage: (nom: string) => boolean; standaloneIos?: boolean }): boolean {
  if (indices.standaloneIos) return true;
  return (
    indices.modeAffichage("fullscreen") ||
    indices.modeAffichage("standalone") ||
    indices.modeAffichage("minimal-ui")
  );
}

/** Le plein écran est-il possible pour la page ? (Absent sur iPhone.) */
export function pleinEcranDisponible(doc: { fullscreenEnabled?: boolean; webkitFullscreenEnabled?: boolean }): boolean {
  return Boolean(doc.fullscreenEnabled || doc.webkitFullscreenEnabled);
}

/** Plateformes où le bouton « Passer en plein écran » a un sens pour la page. */
export function peutPleinEcranParPlateforme(p: Plateforme): boolean {
  return p === "android-chrome" || p === "android-samsung" || p === "android-firefox";
}

export type Etape = { icone: "partager" | "ecran-accueil" | "ajouter" | "menu-points" | "menu-barres" | "installer" | "ouvrir"; texte: string };
export type Tuto = { titre: string; etapes: Etape[]; note?: string };

/** Contenu du tuto d’installation de chaque plateforme (trois étapes au plus). */
export function contenuTuto(p: Plateforme): Tuto {
  switch (p) {
    case "ios-safari":
      return {
        titre: "Sur l’écran d’accueil",
        etapes: [
          { icone: "partager", texte: "Touche Partager, ou le menu en bas" },
          { icone: "ecran-accueil", texte: "Choisis «\u00A0Sur l’écran d’accueil\u00A0»" },
          { icone: "ajouter", texte: "Touche Ajouter, puis ouvre Blink Party depuis ton écran d’accueil" },
        ],
      };
    case "ios-autre":
      return {
        titre: "Sur l’écran d’accueil",
        etapes: [
          { icone: "partager", texte: "Touche Partager dans ton navigateur" },
          { icone: "ecran-accueil", texte: "Choisis «\u00A0Sur l’écran d’accueil\u00A0»" },
          { icone: "ajouter", texte: "Touche Ajouter, puis ouvre Blink Party depuis ton écran d’accueil" },
        ],
        note: "Ou ouvre cette page dans Safari.",
      };
    case "android-samsung":
      return {
        titre: "Sur l’écran d’accueil",
        etapes: [
          { icone: "menu-barres", texte: "Touche le menu (trois barres) du navigateur" },
          { icone: "ecran-accueil", texte: "Choisis «\u00A0Ajouter la page à\u00A0», puis «\u00A0Écran d’accueil\u00A0»" },
          { icone: "ajouter", texte: "Confirme, puis ouvre Blink Party depuis ton écran d’accueil" },
        ],
      };
    case "android-firefox":
      return {
        titre: "Sur l’écran d’accueil",
        etapes: [
          { icone: "menu-points", texte: "Touche le menu (trois points) du navigateur" },
          { icone: "installer", texte: "Choisis «\u00A0Installer\u00A0»" },
          { icone: "ajouter", texte: "Confirme, puis ouvre Blink Party depuis ton écran d’accueil" },
        ],
      };
    case "integre":
      return {
        titre: "Ouvre d’abord cette page dans ton navigateur",
        etapes: [{ icone: "ouvrir", texte: "Chrome ou Safari, selon ton téléphone." }],
      };
    default:
      return {
        titre: "Sur l’écran d’accueil",
        etapes: [
          { icone: "menu-points", texte: "Touche le menu (trois points) du navigateur" },
          { icone: "installer", texte: "Choisis «\u00A0Ajouter à l’écran d’accueil\u00A0» ou «\u00A0Installer l’application\u00A0»" },
          { icone: "ajouter", texte: "Confirme, puis ouvre Blink Party depuis ton écran d’accueil" },
        ],
      };
  }
}

/**
 * Ouvre l’adresse courante dans le vrai navigateur (navigateur intégré) :
 * intention Android, sinon copie de l’adresse. Renvoie le message à afficher, ou null.
 */
export function estAndroid(ua: string): boolean {
  return /Android/i.test(ua);
}

/** Libellé du bouton du navigateur intégré : « Ouvrir » seulement là où l’ouverture est réelle (Android). */
export function libelleOuvrirNavigateur(ua: string): string {
  return estAndroid(ua) ? "Ouvrir dans Chrome" : "Copier l’adresse";
}

export async function ouvrirDansNavigateur(): Promise<string | null> {
  const url = window.location.href;
  if (estAndroid(navigator.userAgent)) {
    const sansProto = url.replace(/^https?:\/\//, "");
    const schema = url.startsWith("https") ? "https" : "http";
    window.location.href = `intent://${sansProto}#Intent;scheme=${schema};package=com.android.chrome;end`;
    return null;
  }
  const presse = typeof navigator !== "undefined" ? navigator.clipboard : undefined;
  if (presse && typeof presse.writeText === "function") {
    try {
      await presse.writeText(url);
      return "Adresse copiée. Colle-la dans Safari ou Chrome.";
    } catch {
      /* repli ci-dessous */
    }
  }
  return `Copie cette adresse dans ton navigateur : ${url}`;
}
