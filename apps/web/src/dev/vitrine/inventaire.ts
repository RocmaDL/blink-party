// Inventaire de la vitrine (/dev/vitrine) : ce qui existe sur le disque, lu à chaque affichage. Sert la page, la route
// des fichiers et `vitrine.test.ts`. Rien à tenir à jour ici, sauf pour ajouter un dossier d’assets visibles.

import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { extname, join } from "node:path";

export type Section = "icones" | "objets" | "modeles" | "images" | "sons";

/** Dossiers lus, depuis la racine du dépôt, dans l’ordre de priorité des doublons (le premier garde la fiche). */
export const SOURCES: { section: Section; dossier: string; extensions: string[]; sousDossiers?: boolean }[] = [
  { section: "icones", dossier: "apps/web/public/da", extensions: [".svg"] },
  { section: "icones", dossier: "apps/plateau-godot/assets/pictos", extensions: [".svg"] },
  { section: "icones", dossier: "direction-artistique/assets", extensions: [".svg"] },
  { section: "icones", dossier: "apps/web/public/icones", extensions: [".png"] },
  { section: "objets", dossier: "apps/web/public/objets", extensions: [".webp", ".png"] },
  { section: "modeles", dossier: "apps/plateau-godot/assets/modeles", extensions: [".glb"] },
  { section: "modeles", dossier: "apps/plateau-godot/assets/tiers", extensions: [".glb"], sousDossiers: true },
  { section: "images", dossier: "apps/web/public/mini-jeux", extensions: [".webp", ".png", ".jpg", ".svg"], sousDossiers: true },
  { section: "sons", dossier: "apps/web/public/son", extensions: [".ogg"] },
];

/** Préfixe des fichiers servis par la route de développement (ceux qui ne sont pas dans `public/`). */
export const PREFIXE_ROUTE = "/dev/vitrine/fichier/";
const PUBLIC = "apps/web/public/";

export interface Fichier {
  section: Section;
  /** Chemin depuis la racine du dépôt : la clé de sa fiche. */
  chemin: string;
  url: string;
  octets: number;
  /** Copies identiques ailleurs (même nom, même contenu) : une seule fiche. */
  copies: string[];
}

export const urlDe = (chemin: string) => (chemin.startsWith(PUBLIC) ? `/${chemin.slice(PUBLIC.length)}` : PREFIXE_ROUTE + chemin);

function lister(racine: string, dossier: string, sousDossiers: boolean): string[] {
  let entrees;
  try {
    entrees = readdirSync(join(racine, dossier), { withFileTypes: true });
  } catch {
    return [];
  }
  return entrees
    .flatMap((e) => (e.isDirectory() ? (sousDossiers ? lister(racine, `${dossier}/${e.name}`, true) : []) : [`${dossier}/${e.name}`]))
    .sort();
}

export function inventaire(racine: string): Fichier[] {
  const vus = new Map<string, Fichier>();
  const fichiers: Fichier[] = [];
  for (const s of SOURCES) {
    for (const chemin of lister(racine, s.dossier, s.sousDossiers ?? false)) {
      if (!s.extensions.includes(extname(chemin).toLowerCase())) continue;
      const contenu = readFileSync(join(racine, chemin));
      const empreinte = `${chemin.split("/").pop()}:${createHash("sha1").update(contenu).digest("hex")}`;
      const deja = vus.get(empreinte);
      if (deja) {
        deja.copies.push(chemin);
        continue;
      }
      const f: Fichier = { section: s.section, chemin, url: urlDe(chemin), octets: contenu.length, copies: [] };
      vus.set(empreinte, f);
      fichiers.push(f);
    }
  }
  return fichiers;
}

export interface Jeton {
  nom: string;
  valeur: string;
  /** Titre de la partie de tokens.css (« Couleurs de base », « Mouvement »…). */
  groupe: string;
}

/** Jetons du premier bloc `:root` de tokens.css, avec le titre numéroté de leur partie (sa première phrase). */
export function lireJetons(css: string): Jeton[] {
  const bloc = css.slice(css.indexOf(":root"), css.indexOf("\n}", css.indexOf(":root")));
  const jetons: Jeton[] = [];
  let groupe = "";
  for (const ligne of bloc.split("\n")) {
    const titre = /^\s*(\d+)\.\s+(.+?)\s*$/.exec(ligne);
    if (titre) groupe = titre[2]!.split(/\.(?: |$)/)[0]!;
    const m = /^\s*(--[a-z0-9-]+)\s*:\s*([^;]+);/.exec(ligne);
    if (m) jetons.push({ nom: m[1]!, valeur: m[2]!.trim(), groupe });
  }
  return jetons;
}

/** Valeur finale d’un jeton, `var(--x)` suivis. */
export function resoudre(nom: string, valeurs: Record<string, string>, profondeur = 0): string {
  const v = valeurs[nom] ?? "";
  const ref = /^var\((--[a-z0-9-]+)\)$/.exec(v);
  return ref && profondeur < 10 ? resoudre(ref[1]!, valeurs, profondeur + 1) : v;
}

function luminance(hex: string): number | null {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1]!.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** Contraste WCAG 2.x entre deux couleurs #RRGGBB, ou null si l’une n’en est pas une. */
export function contraste(a: string, b: string): number | null {
  const [la, lb] = [luminance(a), luminance(b)];
  if (la === null || lb === null) return null;
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

// Familles des écrans de /apercu, lues dans l’identifiant du scénario (`tele-…`, `tel-…`). Première règle qui convient ;
// un scénario qu’aucune ne reconnaît va dans « Autres écrans » : il est montré quand même.
const FAMILLES: [RegExp, string][] = [
  [/-(mj|competition)\b/, "Mini-jeux : Compte juste et écrans communs"],
  [/-meme\b/, "Mini-jeu : Mème pas peur"],
  [/-sauter\b/, "Mini-jeu : Ça va sauter"],
  [/-trait\b/, "Mini-jeu : Trait pour trait"],
  [/-balade\b/, "Mini-jeu : Balade ministère"],
  [/-blind\b/, "Mini-jeu : Blind test"],
  [/-roulette\b/, "Mini-jeu : La roulette à tartes"],
  [/-pomme\b/, "Mini-jeu : Tout pour ma pomme"],
  [/-passager\b/, "Mini-jeu : Passager clandestin"],
  [/-quiz\b/, "Mini-jeu : Grand quiz"],
  [/-ordre\b/, "Ordre de passage"],
  [/-annonce-tour\b/, "Tour de jeu et carte"],
  [/-(pause|annonce|erreur|connexion|reconnexion|retire|parti|ailleurs|introuvable|confie|passer)\b/, "Pause, connexion, erreurs"],
  [/-(intro|clin)\b/, "Introduction et transitions"],
  [/-film\b/, "Films de présentation"],
  [/-(lobby|profil|attente)\b/, "Lobby et attente"],
  [/-(station|objets?|graine|halte)\b/, "Station et objets"],
  [/-pari\b/, "Paris sur le dé"],
  [/-(serre|lunette|pie|cueillette|attraction|duel|crepuscule|evenement|blink|voix)\b/, "Lieux, duels, événements"],
  [/-(tour|mon|au|de|carte|cible|route|regarde)\b/, "Tour de jeu et carte"],
  [/-(recompenses|filants|bonus)\b/, "Récompenses et Blinks filants"],
  [/-(podium|fin)\b/, "Podium et fin"],
];
export const AUTRES_ECRANS = "Autres écrans";

export function familleScenario(id: string): string {
  return FAMILLES.find(([re]) => re.test(id))?.[1] ?? AUTRES_ECRANS;
}
