#!/usr/bin/env node
// Générateur de mini-jeu : crée le module serveur (avec son bot), les types partagés, les écrans web, les essais par
// famille et la fiche de qualité, puis les déclare dans les trois registres. Sans dépendance, n’écrase jamais rien.
// Le jeu d’exemple tourne tel quel, mais « npm run verifier-mini-jeu » le refuse tant qu’il reste un TODO ou une fiche vide.
// Les écrans partent de la bibliothèque partagée (apps/web/src/composants), dont le registre est mis à jour.
//
//   npm run nouveau-mini-jeu -- <id-en-kebab> "<Nom affiché>"
//   npm run nouveau-mini-jeu -- --supprimer <id>
//
// Guide : docs/ajouter-un-mini-jeu.md. Gabarits : scripts/gabarits/mini-jeu/.
// Variable d’environnement BLINK_RACINE : racine du dépôt à modifier (par défaut, celle de ce script).

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { A_REMPLIR, cheminFiche, nouvelleFiche } from "./mini-jeu/fiche.mjs";

const ICI = dirname(fileURLToPath(import.meta.url));
const RACINE = resolve(process.env.BLINK_RACINE ?? join(ICI, ".."));
const GABARITS = join(ICI, "gabarits", "mini-jeu");
const MARQUE = "Créé par « npm run nouveau-mini-jeu »";

const USAGE = `Usage :
  npm run nouveau-mini-jeu -- <id-en-kebab> "<Nom affiché>"
  npm run nouveau-mini-jeu -- --supprimer <id>

Exemple : npm run nouveau-mini-jeu -- tape-taupe "Tape-taupe"`;

function echec(message) {
  console.error(`Erreur : ${message}`);
  process.exit(1);
}

// ---------- Noms dérivés de l’identifiant ----------

const majuscule = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const pascal = (id) => id.split("-").map(majuscule).join("");
const camel = (id) => {
  const p = pascal(id);
  return p.charAt(0).toLowerCase() + p.slice(1);
};
const majuscules = (id) => id.replaceAll("-", "_").toUpperCase();

function verifierId(id) {
  if (!id) echec(`identifiant manquant.\n\n${USAGE}`);
  if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(id) || id.length > 40) {
    echec(`identifiant « ${id} » invalide : kebab-case en minuscules sans accent (lettres, chiffres, tirets), commençant par une lettre, 40 caractères au plus.`);
  }
}

function verifierNom(nom) {
  if (!nom || !nom.trim()) echec(`nom affiché manquant.\n\n${USAGE}`);
  if (nom.trim().length > 40) echec("nom affiché trop long (40 caractères au plus).");
  if (/[<>{}"\\`$\u0000-\u001f]/.test(nom)) echec("nom affiché invalide : pas de < > { } \" \\ ` $ ni de saut de ligne.");
}

// ---------- Les trois registres et leurs lignes ----------

function chemins(id) {
  const r = (...p) => join(RACINE, ...p);
  return {
    serveurModule: r("apps/server/src/mini-jeux", `${id}.ts`),
    serveurIndex: r("apps/server/src/mini-jeux/index.ts"),
    serveurTest: r("apps/server/tests", `mini-jeu-${id}.test.ts`),
    partage: r("packages/shared/src/mini-jeux", `${id}.ts`),
    partageIndex: r("packages/shared/src/index.ts"),
    webDossier: r("apps/web/src/mini-jeux", id),
    webEcrans: r("apps/web/src/mini-jeux", id, "index.tsx"),
    webIndex: r("apps/web/src/mini-jeux/index.ts"),
    fiche: r(cheminFiche(id)),
  };
}

const lignes = (id) => ({
  serveurImport: `import { ${camel(id)} } from "./${id}.js";`,
  serveurMembre: camel(id),
  partageExport: `export * from "./mini-jeux/${id}.js";`,
  webImport: `import { ${camel(id)} } from "./${id}";`,
  webEntree: `  "${id}": ${camel(id)},`,
});

const lire = (f) => readFileSync(f, "utf8");

/** Remet à jour « quel mini-jeu utilise quel composant ». Un échec n’annule rien : on dit quoi lancer. */
function mettreAJourRegistre() {
  const script = join(RACINE, "apps/web/scripts/composants.mjs");
  if (!existsSync(script)) return;
  const r = spawnSync(process.execPath, [script], { env: { ...process.env, BLINK_RACINE: RACINE }, encoding: "utf8" });
  if (r.status !== 0) console.error(`Registre des composants non mis à jour. Lancer « npm run composants » :\n${(r.stderr || r.stdout || "").trim()}`);
}

/** Les composants de la bibliothèque, un par ligne, pour qui commence un jeu. */
function listerComposants() {
  const f = join(RACINE, "apps/web/src/composants/registre.json");
  if (!existsSync(f)) return "";
  const { composants } = JSON.parse(lire(f));
  const large = Math.max(...composants.map((c) => c.nom.length));
  return composants.map((c) => `  ${c.nom.padEnd(large)}  ${c.role}`).join("\n");
}

/** Ajoute `ligne` après la dernière ligne d’import (`motif`) ; null si le fichier n’a pas la forme attendue. */
function ajouterImport(texte, ligne) {
  const l = texte.split("\n");
  let dernier = -1;
  l.forEach((x, i) => {
    if (/^import .* from "\.\/.*";$/.test(x)) dernier = i;
  });
  if (dernier < 0) return null;
  l.splice(dernier + 1, 0, ligne);
  return l.join("\n");
}

function ajouterServeur(texte, id) {
  const { serveurImport, serveurMembre } = lignes(id);
  const avecImport = ajouterImport(texte, serveurImport);
  if (avecImport === null) return null;
  const re = /(const MODULES: ModuleMiniJeu\[\] = \[)([^\]]*)(\];)/;
  if (!re.test(avecImport)) return null;
  return avecImport.replace(re, (_, debut, milieu, fin) => {
    const m = milieu.trim().replace(/,$/, "");
    return `${debut}${m ? `${m}, ` : ""}${serveurMembre}${fin}`;
  });
}

function ajouterWeb(texte, id) {
  const { webImport, webEntree } = lignes(id);
  const avecImport = ajouterImport(texte, webImport);
  if (avecImport === null) return null;
  const re = /(export const MINI_JEUX: Record<string, ModuleMiniJeu> = \{\n)([\s\S]*?)(\n\};)/;
  if (!re.test(avecImport)) return null;
  return avecImport.replace(re, (_, debut, milieu, fin) => `${debut}${milieu}\n${webEntree}${fin}`);
}

function ajouterPartage(texte, id) {
  const fin = texte.endsWith("\n") ? "" : "\n";
  return `${texte}${fin}${lignes(id).partageExport}\n`;
}

const sansLigne = (texte, ligne) => {
  const l = texte.split("\n");
  const i = l.indexOf(ligne);
  if (i < 0) return texte;
  l.splice(i, 1);
  return l.join("\n");
};

function retirerServeur(texte, id) {
  const { serveurImport, serveurMembre } = lignes(id);
  const sans = sansLigne(texte, serveurImport);
  return sans.replace(/(const MODULES: ModuleMiniJeu\[\] = \[)([^\]]*)(\];)/, (_, debut, milieu, fin) => {
    const reste = milieu.split(",").map((s) => s.trim()).filter((s) => s && s !== serveurMembre);
    return `${debut}${reste.join(", ")}${fin}`;
  });
}

const retirerWeb = (texte, id) => sansLigne(sansLigne(texte, lignes(id).webImport), lignes(id).webEntree);
const retirerPartage = (texte, id) => sansLigne(texte, lignes(id).partageExport);

// ---------- Création ----------

function remplir(modele, id, nom) {
  const nomEchappe = JSON.stringify(nom).slice(1, -1);
  return modele
    .replaceAll("__NOM__", nomEchappe)
    .replaceAll("__UPPER__", majuscules(id))
    .replaceAll("__PASCAL__", pascal(id))
    .replaceAll("__CAMEL__", camel(id))
    .replaceAll("__ID__", id);
}

function creer(id, nom) {
  verifierId(id);
  verifierNom(nom);
  const c = chemins(id);

  // 1. Tout vérifier avant d’écrire quoi que ce soit.
  const existants = [c.serveurModule, c.serveurTest, c.partage, c.webDossier, c.fiche].filter((f) => existsSync(f));
  if (existants.length > 0) {
    echec(`l’identifiant « ${id} » est déjà pris, rien n’a été modifié. Déjà présent :\n  ${existants.map((f) => relative(RACINE, f)).join("\n  ")}`);
  }
  const registres = [c.serveurIndex, c.partageIndex, c.webIndex];
  for (const f of registres) if (!existsSync(f)) echec(`fichier introuvable : ${relative(RACINE, f)} (mauvaise racine ?).`);
  const idsDeclares = [...lire(c.serveurIndex).matchAll(/from "\.\/([a-z0-9-]+)\.js"/g)].map((m) => m[1]);
  if (idsDeclares.includes(id) || lire(c.webIndex).includes(`"${id}":`) || lire(c.partageIndex).includes(`/${id}.js"`)) {
    echec(`l’identifiant « ${id} » figure déjà dans un registre, rien n’a été modifié.`);
  }
  for (const f of [c.serveurIndex, c.webIndex]) {
    if (new RegExp(`\\b${camel(id)}\\b`).test(lire(f))) echec(`le nom « ${camel(id)} » est déjà utilisé dans ${relative(RACINE, f)}, choisissez un autre identifiant.`);
  }

  const serveurIndex = ajouterServeur(lire(c.serveurIndex), id);
  const webIndex = ajouterWeb(lire(c.webIndex), id);
  if (serveurIndex === null) echec(`${relative(RACINE, c.serveurIndex)} n’a pas la forme attendue (import ./x.js et « const MODULES: ModuleMiniJeu[] = [...] »). Rien n’a été modifié.`);
  if (webIndex === null) echec(`${relative(RACINE, c.webIndex)} n’a pas la forme attendue (import ./x et « export const MINI_JEUX ... = { ... } »). Rien n’a été modifié.`);
  const partageIndex = ajouterPartage(lire(c.partageIndex), id);

  const gabarit = (f) => remplir(lire(join(GABARITS, f)), id, nom);
  const fichiers = [
    [c.serveurModule, gabarit("serveur.ts.tpl")],
    [c.partage, gabarit("partage.ts.tpl")],
    [c.webEcrans, gabarit("web.tsx.tpl")],
    [c.serveurTest, gabarit("test-serveur.ts.tpl")],
    [c.fiche, nouvelleFiche(nom)],
  ];
  const modifies = [
    [c.serveurIndex, serveurIndex],
    [c.partageIndex, partageIndex],
    [c.webIndex, webIndex],
  ];

  // 2. Écrire (drapeau « wx » : jamais d’écrasement), défaire si une écriture échoue.
  const originaux = new Map(modifies.map(([f]) => [f, lire(f)]));
  const crees = [];
  try {
    mkdirSync(c.webDossier, { recursive: true });
    mkdirSync(dirname(c.fiche), { recursive: true });
    for (const [f, contenu] of fichiers) {
      writeFileSync(f, contenu, { flag: "wx" });
      crees.push(f);
    }
    for (const [f, contenu] of modifies) writeFileSync(f, contenu);
  } catch (e) {
    for (const f of crees) rmSync(f, { force: true });
    rmSync(c.webDossier, { recursive: true, force: true });
    for (const [f, texte] of originaux) writeFileSync(f, texte);
    echec(`écriture impossible (${e.message}). Tout a été défait.`);
  }

  mettreAJourRegistre();
  const rel = (f) => relative(RACINE, f);
  console.log(`Mini-jeu « ${nom} » (${id}) créé.\n`);
  console.log("Fichiers créés :");
  for (const [f] of fichiers) console.log(`  ${rel(f)}`);
  console.log("\nDéclaré dans :");
  for (const [f] of modifies) console.log(`  ${rel(f)}`);
  console.log(`
Interface : tous les mini-jeux partagent la bibliothèque apps/web/src/composants.
${listerComposants()}

  Chercher : npm run composants -- --chercher <mot>. Regarder : /dev/composants. Détails : apps/web/src/composants/REGISTRE.md
  Il existe : l’importer. Il manque peu de chose : l’améliorer ou lui ajouter une variante, dans la bibliothèque.
  Rien ne convient : npm run composants -- --nouveau <nom-en-kebab>.
  Un composant général ne reste jamais dans le dossier du jeu : les tests web le refusent.

Suite :
  1. Lire docs/mini-jeux/normes.md : ce que ton jeu doit respecter, et comment c’est vérifié.
  2. Remplacer chaque « TODO » : la règle, le bot, les écrans, les essais. L’essayer : /dev/mini-jeu/${id}
  3. npm run verifier-mini-jeu -- ${id} --rapide   (pendant l’écriture : essais seulement)
     npm run verifier-mini-jeu -- ${id}            (avant de livrer : tout, avec les captures)
  4. Remplir ${cheminFiche(id)} : ce que seule une personne peut juger.
  Retirer ce mini-jeu : npm run nouveau-mini-jeu -- --supprimer ${id}`);
}

// ---------- Suppression ----------

function supprimer(id) {
  verifierId(id);
  const c = chemins(id);
  const fichiers = [c.serveurModule, c.partage, c.webEcrans, c.serveurTest];
  // La fiche part aussi, sauf si quelqu’un y a écrit : ses constats ne se refont pas.
  const ficheVide = existsSync(c.fiche) && !lire(c.fiche).split("\n").some((l) => /^\| `oeil-/.test(l) && !l.includes(`| ${A_REMPLIR} | ${A_REMPLIR} |`));
  const presents = fichiers.filter((f) => existsSync(f));
  if (presents.length === 0) echec(`aucun mini-jeu « ${id} » à supprimer.`);
  // Ne retirer que ce que le générateur a créé.
  for (const f of presents) {
    if (!lire(f).includes(MARQUE)) {
      echec(`${relative(RACINE, f)} n’a pas été créé par le générateur (marque absente) : suppression refusée, rien n’a été modifié.`);
    }
  }
  if (existsSync(c.webDossier)) {
    const autres = readdirSync(c.webDossier).filter((n) => n !== "index.tsx");
    if (autres.length > 0) echec(`${relative(RACINE, c.webDossier)} contient d’autres fichiers (${autres.join(", ")}) : suppression refusée, rien n’a été modifié.`);
  }

  const maj = [
    [c.serveurIndex, retirerServeur],
    [c.partageIndex, retirerPartage],
    [c.webIndex, retirerWeb],
  ];
  for (const [f, retirer] of maj) {
    if (!existsSync(f)) continue;
    const avant = lire(f);
    const apres = retirer(avant, id);
    if (apres !== avant) writeFileSync(f, apres);
  }
  if (ficheVide) presents.push(c.fiche);
  for (const f of presents) rmSync(f, { force: true });
  if (existsSync(c.webDossier)) rmSync(c.webDossier, { recursive: true, force: true });
  mettreAJourRegistre();

  console.log(`Mini-jeu « ${id} » supprimé :`);
  for (const f of presents) console.log(`  - ${relative(RACINE, f)}`);
  for (const [f] of maj) console.log(`  ~ ${relative(RACINE, f)} (déclaration retirée)`);
  if (existsSync(c.fiche)) console.log(`  Gardée, car elle est remplie : ${relative(RACINE, c.fiche)}`);
}

// ---------- Point d’entrée ----------

const args = process.argv.slice(2);
if (args.length === 0 || args.includes("--aide") || args.includes("-h") || args.includes("--help")) {
  console.log(USAGE);
  process.exit(args.length === 0 ? 1 : 0);
}
if (args[0] === "--supprimer") {
  if (args.length !== 2) echec(`--supprimer attend exactement un identifiant.\n\n${USAGE}`);
  supprimer(args[1]);
} else {
  if (args.length !== 2) echec(`deux arguments attendus : l’identifiant puis le nom affiché (entre guillemets).\n\n${USAGE}`);
  if (args[0].startsWith("-")) echec(`option inconnue « ${args[0]} ».\n\n${USAGE}`);
  creer(args[0], args[1]);
}
