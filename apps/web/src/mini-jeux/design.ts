// Contrôle automatique, volontairement simple, des règles de DESIGN.md vérifiables dans le code d’un mini-jeu web
// (`apps/web/src/mini-jeux/**`, fichiers .css et .tsx, et les pages HTML des jeux en iframe) :
//   jaune-blink   : #FFD23F est réservé au Blink (jamais dans un mini-jeu) ;
//   mouvement     : on n’anime que `transform` (ou `translate`, `scale`, `rotate`) et `opacity` (transitions et @keyframes) ;
//   texte-tele    : pas de texte de moins de 36 px sur la télé ;
//   cible-tactile : pas de bouton de moins de 48 px sur le téléphone.
//   couleur, police, ombre, rayon : jamais de valeur en dur, un jeton de src/styles/tokens.css, et un rayon s’emploie seul ;
//                   pas de color-mix, inconnu de la télé, sauf dans ce qui n’est qu’au téléphone ;
//   balise        : pas de <button>, <input>… brut dans un jeu React : le composant de src/composants ;
//   classe        : un jeu n’emploie que ses propres classes (pas « bp-… », ni celles de la télé ou du téléphone) ;
//   copie         : pas de composant de la bibliothèque recopié, pas de code repris d’un autre mini-jeu.
// Un contrôle statique ne voit pas tout (tailles calculées, classes de feuilles externes) : il attrape les écarts
// écrits en dur. Une ligne peut être exemptée avec le commentaire `design-ok: <raison>` (valeurs) ou
// `biblio-ok: <raison>` (balise, classe, copie), sur la ligne ou juste au-dessus. La raison est obligatoire.
//
// Convention pour que les deux dernières règles s’appliquent : nommer les composants `Tele…` et `Telephone…`
// (fonction ou constante de premier niveau), ou mettre les styles dans des fichiers `tele*.css` / `telephone*.css`.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

export interface ProblemeDesign {
  fichier: string;
  ligne: number;
  regle: "jaune-blink" | "mouvement" | "texte-tele" | "cible-tactile" | "couleur" | "police" | "ombre" | "rayon" | "balise" | "classe" | "copie";
  message: string;
}

const AUTORISES_MOUVEMENT = new Set(["transform", "translate", "scale", "rotate", "opacity", "none", "transform-origin"]);
const TEXTE_TELE_MIN = 36;
const CIBLE_MIN = 48;

const ligneDe = (texte: string, index: number): number => texte.slice(0, index).split("\n").length;

/** Exemption écrite sur la ligne ou juste au-dessus. Sans raison après les deux-points, elle ne compte pas. */
function estExempte(lignes: string[], n: number, mot: "design-ok" | "biblio-ok"): boolean {
  const motif = new RegExp(`${mot}\\s*:\\s*[^\\s*/}]`);
  const dessus = lignes[n - 2] ?? "";
  return motif.test(lignes[n - 1] ?? "") || (motif.test(dessus) && /^\s*(?:\/\/|\/\*|\{\/\*|<!--)/.test(dessus));
}

/** Même texte, commentaires remplacés par des espaces : les numéros de ligne ne bougent pas. */
function sansCommentaires(nom: string, texte: string): string {
  const blanc = (m: string) => m.replace(/[^\n]/g, " ");
  let t = texte.replace(/\/\*[\s\S]*?\*\//g, blanc);
  if (/\.html?$/.test(nom)) t = t.replace(/<!--[\s\S]*?-->/g, blanc);
  if (!/\.css$/.test(nom)) t = t.replace(/(^|[\s;{}(,])\/\/[^\n]*/g, (m, avant: string) => avant + blanc(m.slice(avant.length)));
  return t;
}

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
  const exempte = (n: number) => estExempte(lignes, n, "design-ok");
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

  // 5. Valeurs en dur : elles viennent des jetons
  const code = sansCommentaires(nom, contenu);
  const jeton = (quoi: string) => `${quoi} : prendre un jeton de src/styles/tokens.css`;
  const couleurEnDur = (quoi: string) => `${jeton(`couleur en dur « ${quoi} »`)}, var(--texte), var(--papier), var(--sol) ou var(--joueur). Les pigments var(--c-…) sont aux dessins`;
  for (const m of code.matchAll(/(?<![&\w-])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|\b(?:rgb|hsl|hwb|lab|lch|oklab|oklch)a?\(/gi)) {
    const i = m.index ?? 0;
    if (/^#ffd23f/i.test(m[0]) || /^rgba?\(\s*255\s*,\s*210\s*,\s*63\b/.test(code.slice(i, i + 30))) continue; // déjà signalé : jaune-blink
    const suite = /[;{}]/.exec(code.slice(i));
    if (!estTsx && suite?.[0] === "{") continue; // sélecteur #identifiant
    if (/(?:href|xlinkHref|id|htmlFor)=["'{`]*$/.test(code.slice(Math.max(0, i - 14), i))) continue; // ancre
    ajouter(i, "couleur", couleurEnDur(m[0].replace("(", "(…)")));
  }
  for (const m of code.matchAll(/\b(?:color|background(?:-color|Color)?|fill|stroke|border(?:-color|Color)?|fillStyle|strokeStyle)\s*[:=]\s*["'{`]*[^;"'`}\n]*?\b(white|black|red|green|blue|yellow|orange|purple|pink|gr[ae]y|gold|silver|cyan|magenta|brown|navy|teal|lime|violet|indigo|crimson|tomato)\b/gi)) {
    ajouter(m.index ?? 0, "couleur", couleurEnDur(m[1] as string));
  }
  for (const m of code.matchAll(/\bcolor-mix\(/g)) {
    if (zoneDe(m.index ?? 0) !== "telephone") ajouter(m.index ?? 0, "couleur", "color-mix : la télé (Chromium 108) ne le connaît pas, la couleur manquerait. Prendre un jeton");
  }
  for (const m of code.matchAll(/\b(?:font-family|fontFamily)\s*:\s*["'`]?([^;}\n]+)/g)) {
    if (!/var\(--police-|inherit/.test(m[1] as string)) ajouter(m.index ?? 0, "police", `${jeton("police en dur")}, var(--police-titre), var(--police-texte) ou var(--police-code)`);
  }
  for (const m of code.matchAll(/(?:^|[\s;{"'(])font\s*:\s*["'`]?([^;}\n]*\d(?:px|em|rem|vw|vh|%)[^;}\n]*)/g)) {
    if (!/var\(--police-|inherit/.test(m[1] as string)) ajouter((m.index ?? 0) + 1, "police", `${jeton("police en dur")}, var(--police-titre), var(--police-texte) ou var(--police-code)`);
  }
  for (const m of code.matchAll(/\.font\s*=\s*(["'`])((?:(?!\1).)*)\1/g)) {
    if (/\d(?:px|em)\s+[a-z]/i.test(m[2] as string)) ajouter(m.index ?? 0, "police", "police en dur dans un canvas : hote.jeton(\"police-texte\")");
  }
  for (const m of code.matchAll(/\b(?:box-shadow|text-shadow|boxShadow|textShadow)\s*:\s*["'`]?([^;}\n]+)/g)) {
    if (!/^(?:none|inherit|var\(--ombre-[\w-]+\))\s*["'`]?,?\s*$/.test((m[1] as string).trim())) ajouter(m.index ?? 0, "ombre", `${jeton("ombre en dur")}, var(--ombre-tranche). Aucune ombre floue`);
  }
  for (const m of code.matchAll(/\b(?:drop-shadow|blur)\(/g)) ajouter(m.index ?? 0, "ombre", "flou ou ombre portée : trop coûteux sur une télé, aplats seulement (DESIGN.md)");
  for (const m of code.matchAll(/\b(?:border(?:-(?:top|bottom)-(?:left|right))?-radius|border(?:(?:Top|Bottom)(?:Left|Right))?Radius)\s*:\s*["'`]?([^;"'`}\n]+)/g)) {
    const valeur = (m[1] as string).replace(/var\([^)]*\)/g, "").replace(/\b50%/g, "");
    if (/[1-9]/.test(valeur)) ajouter(m.index ?? 0, "rayon", `${jeton(`rayon en dur « ${(m[1] as string).trim()} »`)}, var(--r-champ), --r-bouton, --r-carte, --r-panneau ou --r-pastille`);
    else if (/var\(--r-/.test(m[0]) && !/^border-?radius\s*:\s*["'`]?var\([^()]*\)\s*(?:!important\s*)?$/i.test(m[0])) ajouter(m.index ?? 0, "rayon", `rayon composé « ${m[0].trim()} » : les jetons sont elliptiques, le navigateur jetterait la ligne. Un seul, dans border-radius`);
  }
  return problemes;
}

// ---------- Bibliothèque de composants (src/composants) ----------

interface ComposantConnu {
  nom: string;
  classe: string;
  role: string;
  motsCles: string[];
}

interface Bibliotheque {
  composants: ComposantConnu[];
  /** Blocs CSS des composants : nom → liste de déclarations normalisées. */
  blocs: { origine: string; declarations: Set<string> }[];
}

const DOSSIER_BIBLIOTHEQUE = join(dirname(fileURLToPath(import.meta.url)), "../composants");
let bibliothequeLue: Bibliotheque | null = null;

/** Registre et styles de la bibliothèque, lus une fois. */
function bibliotheque(): Bibliotheque {
  if (bibliothequeLue) return bibliothequeLue;
  const registre = JSON.parse(readFileSync(join(DOSSIER_BIBLIOTHEQUE, "registre.json"), "utf8")) as { composants: (ComposantConnu & { dossier: string })[] };
  bibliothequeLue = {
    composants: registre.composants,
    blocs: registre.composants.flatMap((c) => {
      const id = c.classe.replace(/^bp-/, "");
      return blocsCss(readFileSync(join(DOSSIER_BIBLIOTHEQUE, id, `${id}.css`), "utf8")).map((b) => ({ origine: c.nom, declarations: b.declarations }));
    }),
  };
  return bibliothequeLue;
}

const CHERCHER = "chercher : npm run composants -- --chercher <mot>";

/** Déclarations de chaque règle CSS assez longue pour être une copie (cinq au moins). */
function blocsCss(css: string): { index: number; declarations: Set<string> }[] {
  const propre = sansCommentaires("a.css", css);
  return [...propre.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .map((m) => ({
      index: (m.index ?? 0) + ((m[1] as string).length - (m[1] as string).trimStart().length),
      declarations: new Set((m[2] as string).split(";").map((d) => d.replace(/\s+/g, " ").replace(/\s*:\s*/, ":").trim()).filter(Boolean)),
    }))
    .filter((b) => b.declarations.size >= 5);
}

const recouvrement = (a: Set<string>, b: Set<string>): number => [...a].filter((x) => b.has(x)).length / Math.max(a.size, b.size);

/** Fonctions de premier niveau : nom, position, lignes utiles. */
function fonctions(texte: string): { nom: string; index: number; lignes: string[] }[] {
  const sortie: { nom: string; index: number; lignes: string[] }[] = [];
  for (const m of texte.matchAll(/^(?:export\s+)?(?:default\s+)?(?:async\s+)?(?:function|const)\s+([A-Za-zÀ-ÿ_$][\w$]*)[^\n]*/gm)) {
    const debut = m.index ?? 0;
    const fin = texte.slice(debut).search(/\n[})][^\n]*(?:\n|$)/);
    const corps = fin < 0 ? m[0] : texte.slice(debut, debut + fin);
    sortie.push({ nom: m[1] as string, index: debut, lignes: corps.split("\n").slice(1).map((l) => l.trim()).filter((l) => l.length > 2) });
  }
  return sortie;
}

const BALISES: Record<string, string> = { button: "Bouton (ou Choix, ou Ligne avec surAppui)", input: "Champ", textarea: "Champ", select: "Choix" };

/** Classes écrites dans les attributs className d’un .tsx, sauf celles qui sont complétées par une valeur calculée. */
function classesTsx(code: string): { nom: string; index: number }[] {
  const sortie: { nom: string; index: number }[] = [];
  for (const m of code.matchAll(/\bclassName=/g)) {
    const debut = (m.index ?? 0) + m[0].length;
    let fin = debut + 1;
    if (code[debut] === "{") {
      for (let n = 1; fin < code.length && n > 0; fin++) n += code[fin] === "{" ? 1 : code[fin] === "}" ? -1 : 0;
    } else fin = code.indexOf('"', debut + 1) + 1;
    const valeur = code.slice(debut, fin);
    // Un morceau est une classe quand rien de calculé ne le touche ; les comparaisons (=== "titre") n’en sont pas.
    for (const t of valeur.matchAll(/(["'`}])([^"'`${}]*)(?=["'`$}])/g)) {
      const avant = valeur.slice(0, t.index ?? 0);
      if (/[=!]==?\s*$/.test(avant)) continue;
      const brut = t[2] as string;
      if (/[,?:]|&&|\|\|/.test(brut)) continue; // du code entre deux chaînes, pas une liste de classes
      const suivant = valeur[(t.index ?? 0) + 1 + brut.length];
      for (const c of brut.matchAll(/\S+/g)) {
        const colleDevant = t[1] === "}" && c.index === 0;
        const colleApres = suivant === "$" && (c.index ?? 0) + c[0].length === brut.length;
        if (!colleDevant && !colleApres && /^[a-z][\w-]*$/i.test(c[0])) sortie.push({ nom: c[0], index: debut + (t.index ?? 0) + 1 + (c.index ?? 0) });
      }
    }
  }
  return sortie;
}

/** Règles de la bibliothèque pour un fichier : balises brutes, classes d’ailleurs, composant refait sur place. */
function verifierUsage(nom: string, contenu: string, classesDuJeu: Set<string>): ProblemeDesign[] {
  const { composants } = bibliotheque();
  const lignes = contenu.split("\n");
  const code = sansCommentaires(nom, contenu);
  const problemes: ProblemeDesign[] = [];
  const ajouter = (index: number, regle: ProblemeDesign["regle"], message: string) => {
    const ligne = ligneDe(contenu, index);
    if (!estExempte(lignes, ligne, "biblio-ok")) problemes.push({ fichier: nom, ligne, regle, message });
  };

  if (/\.html?$/.test(nom)) {
    for (const m of code.matchAll(/<(button|input)\b([^>]*)>/g)) {
      if (!/class=["'][^"']*\bbp-/.test(m[2] as string)) ajouter(m.index ?? 0, "balise", `<${m[1]}> sans classe de la bibliothèque : lier /mini-jeux/sdk/blink.css et poser class="${m[1] === "button" ? "bp-bouton" : "bp-champ__saisie"}"`);
    }
    return problemes;
  }
  if (/\.css$/.test(nom)) {
    for (const m of code.matchAll(/\.bp-(?!tele?\b)[\w-]+/g)) {
      ajouter(m.index ?? 0, "classe", `« ${m[0]} » restylée depuis un mini-jeu : ajouter une variante au composant, dans src/composants`);
    }
    return problemes;
  }

  for (const m of code.matchAll(/<(button|input|textarea|select)\b/g)) {
    ajouter(m.index ?? 0, "balise", `<${m[1]}> brut : prendre ${BALISES[m[1] as string]} dans src/composants`);
  }
  for (const m of code.matchAll(/\brole=["'](progressbar|timer)["']/g)) {
    ajouter(m.index ?? 0, "balise", `minuteur ou jauge refait (role="${m[1]}") : prendre Minuteur dans src/composants`);
  }
  for (const c of classesTsx(code)) {
    if (c.nom === "sr-only" || classesDuJeu.has(c.nom)) continue;
    const connu = composants.find((x) => c.nom === x.classe || c.nom.startsWith(`${x.classe}-`) || c.nom.startsWith(`${x.classe}_`));
    ajouter(c.index, "classe", connu ? `classe « ${c.nom} » : importer <${connu.nom}> de src/composants` : `classe « ${c.nom} » absente des styles du jeu : un composant de src/composants (${CHERCHER}), sinon une classe dans le .css du jeu`);
  }

  // Une fonction dont le premier mot est un composant connu, dans un fichier qui n’importe pas ce composant.
  const importes = new Set([...contenu.matchAll(/import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*["'][^"']*composants[^"']*["']/g)].flatMap((m) => (m[1] as string).split(",").map((x) => x.trim().split(/\s+/)[0] as string)));
  for (const f of fonctions(code)) {
    if (!/^[A-ZÀ-Ý]/.test(f.nom) || /^Tele/.test(f.nom)) continue;
    const premier = (/^[A-ZÀ-Ý][a-zà-ÿ0-9]*/.exec(f.nom)?.[0] ?? f.nom).toLowerCase();
    const connu = composants.find((x) => f.nom.startsWith(x.nom) || x.motsCles.some((k) => k === premier));
    if (connu && !importes.has(connu.nom)) ajouter(f.index, "copie", `« ${f.nom} » ressemble au composant ${connu.nom} (${connu.role}) : l’importer de src/composants, l’améliorer ou lui ajouter une variante`);
  }
  return problemes;
}

/** Nom du mini-jeu d’un fichier : son premier dossier sous `dossier`, ou rien pour un fichier à la racine. */
const jeuDe = (dossier: string, f: string): string => {
  const morceaux = relative(dossier, f).split(sep);
  return morceaux.length > 1 ? (morceaux[0] as string) : "";
};

/** Copies : styles repris de la bibliothèque, styles et fonctions repris d’un autre mini-jeu. */
function verifierCopies(dossier: string, racine: string, fichiers: { chemin: string; contenu: string }[]): ProblemeDesign[] {
  const problemes: ProblemeDesign[] = [];
  const signaler = (f: { chemin: string; contenu: string }, index: number, message: string) => {
    const ligne = ligneDe(f.contenu, index);
    if (!estExempte(f.contenu.split("\n"), ligne, "biblio-ok")) problemes.push({ fichier: relative(racine, f.chemin), ligne, regle: "copie", message });
  };
  const vus: { jeu: string; ou: string; declarations: Set<string> }[] = [];
  for (const f of fichiers.filter((x) => x.chemin.endsWith(".css"))) {
    const jeu = jeuDe(dossier, f.chemin);
    for (const b of blocsCss(f.contenu)) {
      const modele = bibliotheque().blocs.find((x) => recouvrement(x.declarations, b.declarations) >= 0.8);
      const voisin = vus.find((x) => x.jeu !== jeu && recouvrement(x.declarations, b.declarations) >= 0.8);
      if (modele) signaler(f, b.index, `styles recopiés du composant ${modele.origine} : l’importer de src/composants`);
      else if (voisin) signaler(f, b.index, `mêmes styles que ${voisin.ou} : en faire un composant de src/composants, utilisé par les deux jeux`);
      vus.push({ jeu, ou: `${relative(racine, f.chemin)}:${ligneDe(f.contenu, b.index)}`, declarations: b.declarations });
    }
  }
  const deja: { jeu: string; ou: string; lignes: Set<string> }[] = [];
  for (const f of fichiers.filter((x) => x.chemin.endsWith(".tsx"))) {
    const jeu = jeuDe(dossier, f.chemin);
    for (const fn of fonctions(sansCommentaires(f.chemin, f.contenu))) {
      if (fn.lignes.length < 6 || /^Tele/.test(fn.nom)) continue;
      const lignes = new Set(fn.lignes);
      const voisin = deja.find((x) => x.jeu !== jeu && recouvrement(x.lignes, lignes) >= 0.8);
      if (voisin) signaler(f, fn.index, `« ${fn.nom} » est presque la même fonction que ${voisin.ou} : la partager (src/composants pour un affichage, src/mini-jeux pour une aide)`);
      deja.push({ jeu, ou: `${fn.nom} dans ${relative(racine, f.chemin)}`, lignes });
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
  const fichiers = fichiersDesign(dossier)
    .filter((f) => !estExportGodot(f))
    .map((chemin) => ({ chemin, contenu: readFileSync(chemin, "utf8") }));
  const classesDuJeu = new Map<string, Set<string>>();
  for (const f of fichiers.filter((x) => x.chemin.endsWith(".css"))) {
    const jeu = jeuDe(dossier, f.chemin);
    const classes = classesDuJeu.get(jeu) ?? new Set<string>();
    for (const m of sansCommentaires(f.chemin, f.contenu).matchAll(/\.([a-z][\w-]*)/gi)) classes.add(m[1] as string);
    classesDuJeu.set(jeu, classes);
  }
  return [
    ...fichiers.flatMap((f) => {
      const nom = relative(racine, f.chemin);
      return [...verifierFichier(nom, f.contenu), ...verifierUsage(nom, f.contenu, classesDuJeu.get(jeuDe(dossier, f.chemin)) ?? new Set())];
    }),
    ...verifierCopies(dossier, racine, fichiers),
  ];
}

/** Page d’export Godot (index.html à côté d’un .wasm) : générée, sans interface écrite à la main. */
const estExportGodot = (f: string): boolean => f.endsWith(".html") && readdirSync(dirname(f)).some((n) => n.endsWith(".wasm"));

export function formater(problemes: ProblemeDesign[]): string {
  return problemes.map((p) => `${p.fichier}:${p.ligne} [${p.regle}] ${p.message}`).join("\n");
}
