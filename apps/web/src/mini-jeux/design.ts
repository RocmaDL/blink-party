// Contrôle automatique, volontairement simple, des règles de DESIGN.md vérifiables dans le code d’un mini-jeu web
// (`apps/web/src/mini-jeux/**`, fichiers .css et .tsx, et les pages HTML des jeux en iframe) :
//   jaune-blink   : #FFD23F est réservé au Blink (jamais dans un mini-jeu) ;
//   mouvement     : on n’anime que `transform` et `opacity` (transitions et @keyframes) ;
//   texte-tele    : pas de texte de moins de 36 px sur la télé ;
//   cible-tactile : pas de bouton de moins de 48 px sur le téléphone.
// Un contrôle statique ne voit pas tout (tailles calculées, classes de feuilles externes) : il attrape les écarts
// écrits en dur. Une ligne peut être exemptée avec le commentaire `design-ok: <raison>`.
//
// Convention pour que les deux dernières règles s’appliquent : nommer les composants `Tele…` et `Telephone…`
// (fonction ou constante de premier niveau), ou mettre les styles dans des fichiers `tele*.css` / `telephone*.css`.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

export interface ProblemeDesign {
  fichier: string;
  ligne: number;
  regle: "jaune-blink" | "mouvement" | "texte-tele" | "cible-tactile";
  message: string;
}

const AUTORISES_MOUVEMENT = new Set(["transform", "opacity", "none", "transform-origin"]);
const TEXTE_TELE_MIN = 36;
const CIBLE_MIN = 48;

const ligneDe = (texte: string, index: number): number => texte.slice(0, index).split("\n").length;

type Zone = "tele" | "telephone" | "commun";

/** Zone de chaque ligne d’un .tsx d’après le dernier composant de premier niveau rencontré. */
function zonesTsx(lignes: string[]): Zone[] {
  let zone: Zone = "commun";
  return lignes.map((l) => {
    const m = /^(?:export\s+)?(?:default\s+)?(?:function|const)\s+([A-Za-zÀ-ÿ_$][\w$]*)/.exec(l);
    if (m) {
      const nom = m[1] as string;
      zone = /^Telephone/.test(nom) ? "telephone" : /^Tele/.test(nom) ? "tele" : "commun";
    }
    return zone;
  });
}

function nomFichierZone(nom: string): Zone {
  const base = nom.split("/").pop() ?? nom;
  if (/^telephone|^tel[-_.]/i.test(base)) return "telephone";
  if (/^tele/i.test(base)) return "tele";
  return "commun";
}

function motsTransition(valeur: string): string[] {
  return valeur
    .split(",")
    .map((p) => (p.trim().split(/\s+/)[0] ?? "").toLowerCase())
    .filter((p) => p !== "" && !/^[\d.]+m?s$/.test(p));
}

/** Contrôle le texte d’un fichier. `nom` sert à choisir les règles (extension) et la zone (tele / telephone). */
export function verifierFichier(nom: string, contenu: string): ProblemeDesign[] {
  const problemes: ProblemeDesign[] = [];
  const lignes = contenu.split("\n");
  const exempte = (n: number) => /design-ok/.test(lignes[n - 1] ?? "");
  const ajouter = (index: number, regle: ProblemeDesign["regle"], message: string) => {
    const ligne = ligneDe(contenu, index);
    if (!exempte(ligne)) problemes.push({ fichier: nom, ligne, regle, message });
  };
  const estTsx = /\.tsx?$/.test(nom);
  const estCss = /\.css$/.test(nom);
  const estHtml = /\.html?$/.test(nom);
  const zones: Zone[] = estTsx ? zonesTsx(lignes) : lignes.map(() => nomFichierZone(nom));
  const zoneDe = (index: number): Zone => zones[ligneDe(contenu, index) - 1] ?? "commun";

  // 1. Jaune du Blink
  for (const m of contenu.matchAll(/#ffd23f\b|rgba?\(\s*255\s*,\s*210\s*,\s*63\b/gi)) {
    ajouter(m.index ?? 0, "jaune-blink", "le jaune #FFD23F est réservé au Blink");
  }

  // 2. Mouvement : transitions…
  for (const m of contenu.matchAll(/transition(?:-property)?\s*:\s*["'`]?([^;"'`}\n]+)/g)) {
    const mauvais = motsTransition(m[1] as string).filter((p) => !AUTORISES_MOUVEMENT.has(p));
    if (mauvais.length > 0) ajouter(m.index ?? 0, "mouvement", `transition sur ${mauvais.join(", ")} : animer seulement transform et opacity`);
  }
  // … et @keyframes
  for (const m of contenu.matchAll(/@keyframes\s+[\w-]+\s*\{/g)) {
    let profondeur = 1;
    let i = (m.index ?? 0) + m[0].length;
    const debut = i;
    while (i < contenu.length && profondeur > 0) {
      if (contenu[i] === "{") profondeur++;
      else if (contenu[i] === "}") profondeur--;
      i++;
    }
    const corps = contenu.slice(debut, i - 1);
    for (const d of corps.matchAll(/([a-z-]+)\s*:/gi)) {
      const prop = (d[1] as string).toLowerCase();
      if (!AUTORISES_MOUVEMENT.has(prop) && prop !== "animation-timing-function") {
        ajouter(debut + (d.index ?? 0), "mouvement", `@keyframes anime « ${prop} » : seulement transform et opacity`);
      }
    }
  }

  // 3. Texte de la télé : tailles en pixels écrites en dur
  const tailles: { index: number; px: number }[] = [];
  for (const m of contenu.matchAll(/font-size\s*:\s*(\d+(?:\.\d+)?)px/gi)) tailles.push({ index: m.index ?? 0, px: Number(m[1]) });
  for (const m of contenu.matchAll(/fontSize\s*:\s*["'`]?(\d+(?:\.\d+)?)(?:px)?["'`]?\s*[,}\n]/g)) tailles.push({ index: m.index ?? 0, px: Number(m[1]) });
  for (const m of contenu.matchAll(/font\s*:\s*[^;}\n]*?(\d+(?:\.\d+)?)px/gi)) tailles.push({ index: m.index ?? 0, px: Number(m[1]) });
  if (estHtml) {
    // une page HTML est tele ou telephone selon sa classe de corps : on ne devine pas, seules les règles communes s’y appliquent
  } else {
    for (const t of tailles) {
      if (zoneDe(t.index) === "tele" && t.px > 0 && t.px < TEXTE_TELE_MIN) {
        ajouter(t.index, "texte-tele", `texte de ${t.px} px sur la télé : ${TEXTE_TELE_MIN} px au moins`);
      }
    }
  }

  // 4. Cibles tactiles du téléphone
  if (estTsx) {
    for (const m of contenu.matchAll(/<button\b/g)) {
      let i = (m.index ?? 0) + m[0].length;
      let accolades = 0;
      while (i < contenu.length && !(contenu[i] === ">" && accolades === 0)) {
        if (contenu[i] === "{") accolades++;
        else if (contenu[i] === "}") accolades--;
        i++;
      }
      const balise = contenu.slice(m.index ?? 0, i);
      if (zoneDe(m.index ?? 0) !== "telephone") continue;
      for (const d of balise.matchAll(/\b(min[Hh]eight|height|min[Ww]idth|width)\s*:\s*["'`]?(\d+(?:\.\d+)?)(?:px)?["'`]?/g)) {
        if (Number(d[2]) < CIBLE_MIN) ajouter((m.index ?? 0) + (d.index ?? 0), "cible-tactile", `bouton de ${d[2]} px sur le téléphone : ${CIBLE_MIN} px au moins`);
      }
    }
  }
  if (estCss && nomFichierZone(nom) === "telephone") {
    for (const m of contenu.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!/button|bouton|btn/i.test(m[1] as string)) continue;
      for (const d of (m[2] as string).matchAll(/(?:min-)?(?:height|width)\s*:\s*(\d+(?:\.\d+)?)px/g)) {
        if (Number(d[1]) < CIBLE_MIN) ajouter((m.index ?? 0) + (m[1] as string).length + (d.index ?? 0), "cible-tactile", `bouton de ${d[1]} px sur le téléphone : ${CIBLE_MIN} px au moins`);
      }
    }
  }
  return problemes;
}

/** Fichiers .css, .tsx et .html d’un dossier, récursivement (hors tests). */
export function fichiersDesign(dossier: string): string[] {
  const sortie: string[] = [];
  const marcher = (d: string) => {
    for (const nom of readdirSync(d)) {
      const chemin = join(d, nom);
      if (statSync(chemin).isDirectory()) marcher(chemin);
      else if (/\.(css|tsx|html)$/.test(nom) && !/\.test\./.test(nom)) sortie.push(chemin);
    }
  };
  try {
    marcher(dossier);
  } catch {
    // dossier absent : rien à contrôler
  }
  return sortie;
}

/** Contrôle tous les fichiers d’un dossier ; les chemins du rapport sont relatifs à `racine`. */
export function verifierDossier(dossier: string, racine: string = dossier): ProblemeDesign[] {
  return fichiersDesign(dossier).flatMap((f) => verifierFichier(relative(racine, f), readFileSync(f, "utf8")));
}

export function formater(problemes: ProblemeDesign[]): string {
  return problemes.map((p) => `${p.fichier}:${p.ligne} [${p.regle}] ${p.message}`).join("\n");
}
