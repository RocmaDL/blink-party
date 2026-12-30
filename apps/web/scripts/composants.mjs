#!/usr/bin/env node
// Bibliothèque de composants : registre, index et outils de recherche. Tout ce qui est généré vient du code et des
// fiches (`src/composants/<composant>/`) : ne jamais modifier les fichiers générés à la main.
//
//   npm run composants                               régénère le registre, les index et les jetons des iframes
//   npm run composants -- --verifier                 échoue si un fichier généré est périmé (utilisé par les tests)
//   npm run composants -- --chercher minuteur        cherche un composant par nom, rôle ou mot-clé
//   npm run composants -- --usages Bouton            qui utilise ce composant, fichier et ligne
//   npm run composants -- --nouveau jauge-duel       crée le squelette d’un composant
//
// Variable d’environnement BLINK_RACINE : racine du dépôt (par défaut, celle de ce script).

import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const ICI = dirname(fileURLToPath(import.meta.url));
const COMMANDE = "npm run composants";
const ENTETE = `Fichier généré par « ${COMMANDE} » : ne pas modifier à la main.`;

/** Chemins de travail pour une racine de dépôt. */
export function chemins(racine = resolve(process.env.BLINK_RACINE ?? join(ICI, "../../.."))) {
  const web = join(racine, "apps/web");
  return {
    racine,
    web,
    biblio: join(web, "src/composants"),
    jeux: join(web, "src/mini-jeux"),
    styles: join(web, "src/styles"),
    sdk: join(web, "public/mini-jeux/sdk"),
  };
}

const lire = (f) => readFileSync(f, "utf8");
const pascal = (id) => id.split("-").map((m) => m.charAt(0).toUpperCase() + m.slice(1)).join("");

function fichiers(dossier, filtre) {
  if (!existsSync(dossier)) return [];
  return readdirSync(dossier)
    .sort()
    .flatMap((n) => {
      const f = join(dossier, n);
      return statSync(f).isDirectory() ? fichiers(f, filtre) : filtre.test(n) ? [f] : [];
    });
}

// ---------- Lecture du code (arbre TypeScript, sans exécuter les composants) ----------

const arbre = (f) => ts.createSourceFile(f, lire(f), ts.ScriptTarget.Latest, true, f.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
const exporte = (n) => (ts.canHaveModifiers(n) ? (ts.getModifiers(n) ?? []) : []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
const doc = (n) =>
  (ts.getJSDocCommentsAndTags(n) ?? [])
    .map((d) => (typeof d.comment === "string" ? d.comment : ""))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
const compact = (t) => t.replace(/\s+/g, " ").trim();

/** Valeurs par défaut lues dans les paramètres déstructurés du composant. */
function defauts(source, nom) {
  const sortie = {};
  for (const n of source.statements) {
    if (!ts.isFunctionDeclaration(n) || n.name?.text !== nom) continue;
    const p = n.parameters[0];
    if (!p || !ts.isObjectBindingPattern(p.name)) continue;
    for (const e of p.name.elements) if (e.initializer && ts.isIdentifier(e.propertyName ?? e.name)) sortie[(e.propertyName ?? e.name).text] = e.initializer.getText(source);
  }
  return sortie;
}

function proprietes(source, nom) {
  const interfaceProps = source.statements.find((n) => ts.isInterfaceDeclaration(n) && n.name.text === `Props${nom}`);
  if (!interfaceProps) return null;
  const parDefaut = defauts(source, nom);
  const props = interfaceProps.members.filter(ts.isPropertySignature).map((m) => {
    const cle = m.name.getText(source);
    const type = compact(m.type?.getText(source) ?? "unknown");
    const union = m.type && ts.isUnionTypeNode(m.type) ? m.type.types : m.type ? [m.type] : [];
    const valeurs = union.filter((t) => ts.isLiteralTypeNode(t) && ts.isStringLiteral(t.literal)).map((t) => t.literal.text);
    return { nom: cle, type, requis: !m.questionToken, ...(parDefaut[cle] !== undefined ? { defaut: parDefaut[cle] } : {}), role: doc(m), ...(valeurs.length > 1 && valeurs.length === union.length ? { valeurs } : {}) };
  });
  const herite = (interfaceProps.heritageClauses ?? []).flatMap((h) => h.types.map((t) => /ComponentProps<"(\w+)">/.exec(t.getText(source))?.[1])).filter(Boolean);
  return { props, herite: herite[0] ?? null };
}

function exportsDe(source) {
  const valeurs = [];
  const types = [];
  for (const n of source.statements) {
    if (!exporte(n)) continue;
    if (ts.isInterfaceDeclaration(n) || ts.isTypeAliasDeclaration(n)) types.push(n.name.text);
    else if (ts.isFunctionDeclaration(n) && n.name) valeurs.push(n.name.text);
    else if (ts.isVariableStatement(n)) for (const d of n.declarationList.declarations) if (ts.isIdentifier(d.name)) valeurs.push(d.name.text);
  }
  return { valeurs, types };
}

/** Retire l’indentation commune d’un extrait de code (la première ligne est déjà collée à gauche). */
function desindenter(code) {
  const l = code.split("\n");
  const marge = Math.min(...l.slice(1).filter((x) => x.trim()).map((x) => /^ */.exec(x)[0].length), 99);
  return [l[0], ...l.slice(1).map((x) => x.slice(marge === 99 ? 0 : marge))].join("\n").trim();
}

/** Exemples : nom, surface, variante et code exact, tiré de la source. */
function lireExemples(f) {
  if (!existsSync(f)) return [];
  const source = arbre(f);
  const sortie = [];
  const visiter = (n) => {
    if (ts.isObjectLiteralExpression(n)) {
      const champ = (cle) => n.properties.find((p) => ts.isPropertyAssignment(p) && p.name.getText(source) === cle)?.initializer;
      const rendu = champ("Rendu");
      if (rendu && ts.isArrowFunction(rendu)) {
        const texte = (x) => (x && ts.isStringLiteralLike(x) ? x.text : undefined);
        const corps = ts.isParenthesizedExpression(rendu.body) ? rendu.body.expression : rendu.body;
        const code = ts.isBlock(corps) ? corps.statements.map((x) => desindenter(x.getText(source))).join("\n") : desindenter(corps.getText(source));
        sortie.push({ nom: texte(champ("nom")) ?? "", surface: texte(champ("surface")) ?? "", ...(texte(champ("variante")) ? { variante: texte(champ("variante")) } : {}), code });
        return;
      }
    }
    ts.forEachChild(n, visiter);
  };
  visiter(source);
  return sortie;
}

/** Noms importés depuis la bibliothèque par un fichier, avec leur ligne. */
export function importsBibliotheque(f) {
  if (!lire(f).includes("composants")) return [];
  const source = arbre(f);
  const sortie = [];
  for (const n of source.statements) {
    if (!ts.isImportDeclaration(n) || !ts.isStringLiteral(n.moduleSpecifier) || !/(^|\/)composants(\/|$)/.test(n.moduleSpecifier.text)) continue;
    const noms = n.importClause?.namedBindings;
    if (noms && ts.isNamedImports(noms)) for (const e of noms.elements) sortie.push({ nom: (e.propertyName ?? e.name).text, ligne: source.getLineAndCharacterOfPosition(e.getStart(source)).line + 1 });
  }
  return sortie;
}

/** Utilisations par mini-jeu : { "blind-test": Set("Bouton", …) }. */
function parMiniJeu(c) {
  const sortie = new Map();
  if (!existsSync(c.jeux)) return sortie;
  for (const id of readdirSync(c.jeux).sort()) {
    const d = join(c.jeux, id);
    if (!statSync(d).isDirectory() || id === "hotes") continue;
    sortie.set(id, new Set(fichiers(d, /\.tsx?$/).flatMap((f) => importsBibliotheque(f).map((i) => i.nom))));
  }
  return sortie;
}

// ---------- Registre ----------

export const PIECES = (dossier) => {
  const nom = pascal(dossier);
  return [`${nom}.tsx`, `${dossier}.css`, "exemples.tsx", "fiche.ts"];
};

/** Lit tous les composants. `problemes` : ce qui manque ou ne concorde pas, avec le geste à faire. */
export async function lireBibliotheque(c = chemins()) {
  const problemes = [];
  const composants = [];
  const jeux = parMiniJeu(c);
  const dossiers = existsSync(c.biblio) ? readdirSync(c.biblio).sort().filter((n) => statSync(join(c.biblio, n)).isDirectory() && n !== "outils") : [];
  for (const dossier of dossiers) {
    const d = join(c.biblio, dossier);
    const manque = PIECES(dossier).filter((f) => !existsSync(join(d, f)));
    if (manque.length > 0) {
      problemes.push(`src/composants/${dossier} : il manque ${manque.join(", ")}. Un composant a toujours quatre fichiers (modèle : src/composants/bouton).`);
      continue;
    }
    const nom = pascal(dossier);
    const source = arbre(join(d, `${nom}.tsx`));
    const { fiche } = await import(`${pathToFileURL(join(d, "fiche.ts")).href}?v=${statSync(join(d, "fiche.ts")).mtimeMs}`);
    const lus = proprietes(source, nom);
    const exemples = lireExemples(join(d, "exemples.tsx"));
    const ou = `src/composants/${dossier}`;
    if (!lus) problemes.push(`${ou}/${nom}.tsx : exporter « interface Props${nom} », le registre y lit les props.`);
    if (!exportsDe(source).valeurs.includes(nom)) problemes.push(`${ou}/${nom}.tsx : exporter la fonction « ${nom} ».`);
    if (fiche.nom !== nom) problemes.push(`${ou}/fiche.ts : le nom doit être « ${nom} », pas « ${fiche.nom} ».`);
    for (const p of lus?.props ?? []) if (!p.role && !["children", "variante", "joueur", "valeur"].includes(p.nom)) problemes.push(`${ou}/${nom}.tsx : la prop « ${p.nom} » n’a pas de commentaire /** … */ (il sert de documentation).`);
    const variantes = lus?.props.find((p) => p.nom === "variante")?.valeurs ?? [];
    const decrites = Object.keys(fiche.variantes);
    for (const v of variantes) if (!decrites.includes(v)) problemes.push(`${ou}/fiche.ts : la variante « ${v} » existe dans le code mais n’est pas décrite.`);
    for (const v of decrites) if (!variantes.includes(v)) problemes.push(`${ou}/fiche.ts : la variante « ${v} » est décrite mais n’existe pas dans la prop « variante ».`);
    for (const f of readdirSync(join(c.biblio, dossier))) if (/\bTODO\b/.test(lire(join(c.biblio, dossier, f)))) problemes.push(`${ou}/${f} : il reste un « TODO » à remplacer.`);
    if (exemples.length === 0) problemes.push(`${ou}/exemples.tsx : au moins un exemple « { nom, surface, Rendu } ».`);
    for (const v of variantes) if (!exemples.some((e) => e.variante === v)) problemes.push(`${ou}/exemples.tsx : aucun exemple pour la variante « ${v} ».`);
    for (const s of fiche.surfaces) if (!exemples.some((e) => e.surface === s)) problemes.push(`${ou}/exemples.tsx : aucun exemple pour la surface « ${s} ».`);
    for (const e of exemples) if (e.variante && !variantes.includes(e.variante)) problemes.push(`${ou}/exemples.tsx : l’exemple « ${e.nom} » cite la variante inconnue « ${e.variante} ».`);
    composants.push({
      nom,
      dossier: ou,
      classe: `bp-${dossier}`,
      famille: fiche.famille,
      role: fiche.role,
      surfaces: [...fiche.surfaces],
      variantes: fiche.variantes,
      etats: [...fiche.etats],
      pasPour: fiche.pasPour,
      motsCles: [...fiche.motsCles],
      props: lus?.props ?? [],
      herite: lus?.herite ?? null,
      exemples,
      miniJeux: [...jeux].filter(([, noms]) => noms.has(nom)).map(([id]) => id),
      _exports: exportsDe(source),
    });
  }
  return { composants, problemes };
}

/** Espaces insécables du français dans la prose, sans toucher au code. */
const typographie = (ligne) =>
  ligne
    .split(/(`[^`]*`)/)
    .map((m, i) => (i % 2 ? m : m.replace(/ ([;?!»]|:(?![-\w]))/g, "\u00a0$1").replaceAll("« ", "«\u00a0")))
    .join("");

const signature = (p) => `\`${p.nom}${p.requis ? "" : "?"}\``;

function registreMarkdown(composants) {
  const l = [`<!-- ${ENTETE} -->`, "# Registre des composants", "", "Avant d’écrire un élément d’interface, chercher ici. Règle de contribution : `CLAUDE.md`, dans ce dossier.", "", "| Composant | Rôle | Surfaces | Variantes | Mini-jeux |", "| --- | --- | --- | --- | --- |"];
  for (const c of composants) l.push(`| [${c.nom}](#${c.nom.toLowerCase()}) | ${c.role} | ${c.surfaces.join(", ")} | ${Object.keys(c.variantes).join(", ") || "aucune"} | ${c.miniJeux.join(", ") || "aucun"} |`);
  for (const c of composants) {
    l.push("", `## ${c.nom}`, "", `${c.role} Dossier : \`${c.dossier}\`. Famille : ${c.famille}. États : ${c.etats.join(", ")}.`, "", `Pas pour : ${c.pasPour}`, "", `Mots-clés : ${c.motsCles.join(", ")}.`);
    if (Object.keys(c.variantes).length > 0) l.push("", ...Object.entries(c.variantes).map(([v, r]) => `- \`${v}\` : ${r}`));
    l.push("", "| Prop | Type | Défaut | Rôle |", "| --- | --- | --- | --- |");
    for (const p of c.props) l.push(`| ${signature(p)} | \`${p.type.replaceAll("|", "\\|")}\` | ${p.defaut ? `\`${p.defaut}\`` : p.requis ? "requis" : ""} | ${p.role.replaceAll("|", "\\|")} |`);
    if (c.herite) l.push("", `Accepte aussi les attributs de \`<${c.herite}>\`.`);
    const vu = new Set();
    const utiles = c.exemples.filter((e) => !vu.has(e.variante ?? "") && vu.add(e.variante ?? ""));
    l.push("", "```tsx", ...utiles.flatMap((e, i) => [...(i ? [""] : []), `// ${e.nom} (${e.surface})`, e.code]), "```");
  }
  let code = false;
  const lignes = l.map((x) => {
    if (x === "```tsx" || x === "```") code = !code;
    return code ? x : typographie(x);
  });
  return `${lignes.join("\n")}\n`;
}

// ---------- Jetons, pour les jeux en iframe (HTML, canvas, Godot) ----------

const sansCommentaires = (css) => css.replace(/\/\*[\s\S]*?\*\//g, "");

/** Jetons de tokens.css, avec les `var()` résolus : { "c-nuit": "#0E1652", … }. */
export function lireJetons(css) {
  const racine = /:root\s*\{([\s\S]*?)\n\}/.exec(sansCommentaires(css))?.[1] ?? "";
  const bruts = new Map([...racine.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], compact(m[2])]));
  const resoudre = (v, n = 0) => (n > 8 ? v : v.replace(/var\(--([\w-]+)\)/g, (t, nom) => (bruts.has(nom) ? resoudre(bruts.get(nom), n + 1) : t)));
  const calculer = (v) => v.replace(/^calc\((\d+)px \* ([\d.]+)\)$/, (_, a, b) => `${Number(a) * Number(b)}px`);
  return Object.fromEntries([...bruts].map(([n, v]) => [n, calculer(resoudre(v))]));
}

const POLICES = ["BlinkTitre.woff2", "WinkySans-jeu.woff2", "Grandstander-signes.woff2", "LilitaOne-OFL.txt", "WinkySans-OFL.txt", "Grandstander-OFL.txt"];

function feuilleIframe(c, composants) {
  const polices = [...sansCommentaires(lire(join(c.styles, "polices.css"))).matchAll(/@font-face\s*\{[^}]*\}/g)]
    .map((m) => compact(m[0]).replaceAll('url("fonts/', 'url("polices/'))
    .filter((b) => POLICES.some((p) => b.includes(p)));
  const css = (f) => sansCommentaires(lire(f)).split("\n").map((x) => x.trimEnd()).filter(Boolean).join("\n");
  const base = css(join(c.styles, "composants.css")).replace(/^@import[^\n]*\n/gm, "");
  return [
    `/* ${ENTETE}`,
    "   Pour un mini-jeu en iframe (HTML, canvas) : <link rel=\"stylesheet\" href=\"/mini-jeux/sdk/blink.css\">",
    "   Polices, jetons de tokens.css et classes de la bibliothèque. Guide : docs/mini-jeux/protocole-blink-hote.md */",
    ...polices,
    css(join(c.styles, "tokens.css")),
    "*, *::before, *::after { box-sizing: border-box; }",
    "button, input { font: inherit; color: inherit; }",
    ".sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }",
    base,
    ...composants.map((x) => css(join(c.web, x.dossier, `${basename(x.dossier)}.css`))),
    "",
  ].join("\n");
}

// ---------- Fichiers générés ----------

/** Contenu attendu de chaque fichier généré : Map(chemin absolu → texte ou Buffer). */
export async function construire(c = chemins()) {
  const { composants, problemes } = await lireBibliotheque(c);
  const attendus = new Map();
  const dans = (f) => join(c.biblio, f);
  const chemin = (x) => `./${basename(x.dossier)}`;
  attendus.set(dans("registre.json"), `${JSON.stringify({ genere: ENTETE, composants: composants.map((x) => Object.fromEntries(Object.entries(x).filter(([k]) => k !== "_exports"))) }, null, 2)}\n`);
  attendus.set(dans("REGISTRE.md"), registreMarkdown(composants));
  attendus.set(
    dans("index.ts"),
    [
      `// ${ENTETE}`,
      ...composants.map((x) => `export { ${[...x._exports.valeurs, ...x._exports.types.map((t) => `type ${t}`)].join(", ")} } from "${chemin(x)}/${x.nom}";`),
      'export { classes } from "./classes";',
      'export { Moi } from "./moi";',
      'export { Presence, useSortie } from "./presence";',
      'export type { JoueurAffiche, Surface } from "./types";',
      "",
    ].join("\n"),
  );
  attendus.set(dans("index.css"), [`/* ${ENTETE} Chargé par src/styles/composants.css. */`, ...composants.map((x) => `@import "${chemin(x)}/${basename(x.dossier)}.css";`), ""].join("\n"));
  attendus.set(
    dans("catalogue.generated.ts"),
    [
      `// ${ENTETE} Lu par la page de développement /dev/composants.`,
      'import type { Exemple } from "./types";',
      ...composants.map((x) => `import { exemples as ${x.nom} } from "${chemin(x)}/exemples";`),
      "",
      `export const EXEMPLES: Record<string, Exemple[]> = { ${composants.map((x) => x.nom).join(", ")} };`,
      "",
    ].join("\n"),
  );
  if (existsSync(join(c.styles, "tokens.css"))) {
    attendus.set(dans("jetons.json"), `${JSON.stringify(lireJetons(lire(join(c.styles, "tokens.css"))), null, 2)}\n`);
    attendus.set(join(c.sdk, "blink.css"), feuilleIframe(c, composants));
    for (const p of POLICES) if (existsSync(join(c.styles, "fonts", p))) attendus.set(join(c.sdk, "polices", p), readFileSync(join(c.styles, "fonts", p)));
  }
  return { composants, problemes, attendus };
}

/** Fichiers générés absents ou différents de ce que le code dit aujourd’hui (chemins relatifs à la racine). */
export async function perimes(c = chemins()) {
  const { problemes, attendus } = await construire(c);
  const liste = [...attendus].filter(([f, contenu]) => !existsSync(f) || !readFileSync(f).equals(Buffer.from(contenu))).map(([f]) => relative(c.racine, f));
  return { problemes, perimes: liste };
}

async function generer(c) {
  const { composants, problemes, attendus } = await construire(c);
  let ecrits = 0;
  for (const [f, contenu] of attendus) {
    if (existsSync(f) && readFileSync(f).equals(Buffer.from(contenu))) continue;
    mkdirSync(dirname(f), { recursive: true });
    writeFileSync(f, contenu);
    ecrits++;
    console.log(`  écrit : ${relative(c.racine, f)}`);
  }
  console.log(`${composants.length} composants au registre, ${ecrits === 0 ? "tout était à jour" : `${ecrits} fichier${ecrits > 1 ? "s" : ""} mis à jour`}.`);
  return problemes;
}

// ---------- Recherche ----------

const normaliser = (t) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export function chercher(composants, demande) {
  const mots = normaliser(demande).split(/[^a-z0-9]+/).filter((m) => m.length > 1);
  return composants
    .map((x) => {
      const fort = normaliser([x.nom, ...x.motsCles, ...Object.keys(x.variantes)].join(" "));
      const faible = normaliser([x.role, ...Object.values(x.variantes), ...x.props.map((p) => `${p.nom} ${p.role}`)].join(" "));
      return { x, note: mots.reduce((n, m) => n + (fort.includes(m) ? 3 : 0) + (faible.includes(m) ? 1 : 0), 0) };
    })
    .filter((r) => r.note > 0)
    .sort((a, b) => b.note - a.note)
    .map((r) => r.x);
}

function usages(c, nom) {
  return fichiers(join(c.web, "src"), /\.tsx?$/)
    .filter((f) => !f.startsWith(c.biblio + sep))
    .flatMap((f) => importsBibliotheque(f).filter((i) => i.nom === nom).map((i) => `${relative(c.racine, f)}:${i.ligne}`));
}

// ---------- Squelette d’un nouveau composant ----------

function nouveau(c, dossier) {
  if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(dossier)) throw new Error(`nom « ${dossier} » invalide : kebab-case en minuscules sans accent (jauge-duel).`);
  const d = join(c.biblio, dossier);
  if (existsSync(d)) throw new Error(`src/composants/${dossier} existe déjà : améliorer ce composant ou lui ajouter une variante.`);
  const nom = pascal(dossier);
  const classe = `bp-${dossier}`;
  mkdirSync(d, { recursive: true });
  const f = {
    [`${nom}.tsx`]: `import type { ReactNode } from "react";\n\nexport interface Props${nom} {\n  /** TODO : ce que cette prop change. */\n  children: ReactNode;\n}\n\n/** TODO : une phrase. */\nexport function ${nom}({ children }: Props${nom}) {\n  return <div className="${classe}">{children}</div>;\n}\n`,
    [`${dossier}.css`]: `/* TODO : une phrase. Tailles du téléphone d’abord, puis la télé sous .bp-tele. Jetons de tokens.css seulement. */\n.${classe} { padding: var(--e-4); border-radius: var(--r-carte); background: var(--surface); color: var(--texte); font: 400 var(--tel-texte)/var(--interligne-texte) var(--police-texte); }\n\n.bp-tele .${classe} { padding: var(--e-6); font-size: var(--tv-texte); }\n`,
    "fiche.ts": `import type { Fiche } from "../types";\n\nexport const fiche: Fiche = {\n  nom: "${nom}",\n  famille: "structure",\n  role: "TODO : à quoi il sert, en une phrase.",\n  surfaces: ["telephone", "tele"],\n  variantes: {},\n  etats: ["repos"],\n  pasPour: "TODO : quand ne pas le prendre, et quoi prendre à la place.",\n  motsCles: ["${dossier.split("-")[0]}"],\n};\n`,
    "exemples.tsx": `import type { Exemple } from "../types";\nimport { ${nom} } from "./${nom}";\n\nexport const exemples: Exemple[] = [\n  { nom: "Au téléphone", surface: "telephone", Rendu: () => <${nom}>Exemple</${nom}> },\n  { nom: "Sur la télé", surface: "tele", Rendu: () => <${nom}>Exemple</${nom}> },\n];\n`,
  };
  for (const [n, contenu] of Object.entries(f)) writeFileSync(join(d, n), contenu, { flag: "wx" });
  console.log(`src/composants/${dossier} créé : ${Object.keys(f).join(", ")}.\nÉcrire le composant (chercher les TODO), puis : ${COMMANDE}, et le regarder sur /dev/composants.`);
}

// ---------- Ligne de commande ----------

async function principal(args) {
  const c = chemins();
  const valeur = (option) => args[args.indexOf(option) + 1] ?? "";
  if (args.includes("--verifier")) {
    const r = await perimes(c);
    for (const p of r.problemes) console.error(`✗ ${p}`);
    for (const f of r.perimes) console.error(`✗ périmé : ${f}`);
    if (r.perimes.length > 0) console.error(`Lancer « ${COMMANDE} » depuis la racine du dépôt.`);
    return r.problemes.length + r.perimes.length === 0 ? 0 : 1;
  }
  if (args.includes("--chercher")) {
    const { composants } = await lireBibliotheque(c);
    const trouves = chercher(composants, args.slice(args.indexOf("--chercher") + 1).join(" "));
    if (trouves.length === 0) console.log("Rien dans la bibliothèque. Relire REGISTRE.md en entier avant de créer un composant.");
    for (const x of trouves.slice(0, 6)) {
      console.log(`${x.nom} (${x.surfaces.join(", ")}) : ${x.role}`);
      for (const [v, r] of Object.entries(x.variantes)) console.log(`   ${v} : ${r}`);
      console.log(`   import { ${x.nom} } from "../../composants";   utilisé par : ${x.miniJeux.join(", ") || "aucun mini-jeu"}`);
    }
    return 0;
  }
  if (args.includes("--usages")) {
    const nom = valeur("--usages");
    const l = usages(c, nom);
    console.log(l.length ? l.join("\n") : `Personne n’importe « ${nom} » hors de la bibliothèque.`);
    return 0;
  }
  if (args.includes("--nouveau")) {
    nouveau(c, valeur("--nouveau"));
    return 0;
  }
  if (args.length > 0) {
    console.error(`Option inconnue : ${args.join(" ")}. Options : --verifier, --chercher <mots>, --usages <Composant>, --nouveau <nom-en-kebab>.`);
    return 1;
  }
  const problemes = await generer(c);
  for (const p of problemes) console.error(`✗ ${p}`);
  return problemes.length === 0 ? 0 : 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  principal(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (e) => {
      console.error(`Erreur : ${e.message}`);
      process.exit(1);
    },
  );
}
