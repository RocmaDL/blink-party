#!/usr/bin/env node
// Catalogue du mini-jeu « Blind test » : des morceaux que presque tout le monde en France reconnaît, chacun retrouvé et
// contrôlé par l’API de recherche d’Apple (sans clé), qui donne l’extrait de 30 s et la pochette.
//
// Entrée : scripts/blind-test-listes/*.json, écrites à la main. Une entrée = { niveau, titre, artiste, annee } et, au besoin :
//   apple      noms de l’artiste chez Apple quand ils diffèrent (« GIMS » pour « Maître Gims »), acceptés aussi en jeu
//   alias      autres noms acceptés en jeu pour l’artiste
//   titres     autres titres acceptés (« Let It Go ») ; ils servent aussi à la recherche
//   oeuvre     film, série, émission… : c’est elle qu’on devine, `annee` est la sienne
//   oeuvres    autres noms acceptés de l’œuvre (« Frozen »)
//   id         identifiant Apple choisi à la main (musiques d’écran, souvent reprises) : contrôlé, pas cherché
//   version    expression que doit contenir le titre Apple, pour le rare tube qui EST un remix
// Sortie : un module TypeScript par liste dans apps/server/src/mini-jeux/blind-test-catalogues/ (le jeu n’ouvre aucune
// connexion) et un rapport : ce qui ne se trouve pas, ou pas au bon artiste, est retiré, jamais remplacé.
//
//   npm run blind-test:catalogue                             # toutes les listes
//   npm run blind-test:catalogue -- ecrans                   # une seule (les autres fichiers restent)
//   npm run blind-test:catalogue -- --cache /tmp/apple       # garde les réponses d’Apple : une relance ne redemande rien
//   npm run blind-test:catalogue -- --sortie /tmp/essai      # écrit ailleurs, pour relire avant de remplacer
//
// Conditions d’usage des extraits à relire avant toute diffusion publique (ils servent d’abord à présenter les titres).

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ICI = dirname(fileURLToPath(import.meta.url));
const LISTES = join(ICI, "blind-test-listes");
/** L’API d’Apple accepte environ 20 appels par minute. */
const PAUSE_MS = 3_100;

const args = process.argv.slice(2);
/** Lit `--nom valeur` et l’ôte de la ligne de commande. */
const option = (nom) => {
  const i = args.indexOf(nom);
  return i >= 0 ? resolve(args.splice(i, 2)[1]) : null;
};
const CACHE = option("--cache");
const DOSSIER = option("--sortie") ?? resolve(join(ICI, "..", "apps", "server", "src", "mini-jeux", "blind-test-catalogues"));
if (CACHE) mkdirSync(CACHE, { recursive: true });

const toutes = readdirSync(LISTES).filter((f) => f.endsWith(".json")).map((f) => f.replace(/\.json$/, "")).sort();
for (const id of args) {
  if (!toutes.includes(id)) {
    console.error(`Liste inconnue : ${id}. Connues : ${toutes.join(", ")}`);
    process.exit(1);
  }
}
const aFaire = args.length ? args : toutes;

const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

/** Réponse JSON d’Apple, au débit permis. Trop de demandes (403, 429) : on patiente et on recommence. */
async function apple(url, essais = 4) {
  const fichier = CACHE && join(CACHE, `${createHash("sha1").update(url).digest("hex")}.json`);
  if (fichier && existsSync(fichier)) return JSON.parse(readFileSync(fichier, "utf8"));
  for (let i = 1; ; i++) {
    await attendre(PAUSE_MS);
    const r = await fetch(url, { headers: { "User-Agent": "blind-test-catalogue" } });
    if (r.ok) {
      const texte = await r.text();
      if (fichier) writeFileSync(fichier, texte);
      return JSON.parse(texte);
    }
    if (i >= essais || (r.status !== 403 && r.status !== 429 && r.status < 500)) throw new Error(`${url} : HTTP ${r.status}`);
    await attendre(20_000 * i);
  }
}

/** Typographie du projet (le banc la vérifie dans les vues) : apostrophe ’, espace insécable avant « : ; ! ? ». */
function typo(texte) {
  return texte
    .replace(/'/g, "’")
    .replace(/\s*([:;!?])/g, "\u00A0$1")
    .replace(/^\u00A0/, "")
    .trim();
}
/** Forme de comparaison : minuscules, sans accents, sans ponctuation ni parenthèses. */
function cle(texte) {
  const nu = texte.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const sans = nu.replace(/\s*[([][^)\]]*[)\]]/g, " ").trim();
  return (sans || nu).replace(/&/g, " and ").replace(/['’.]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

const artistesDe = (texte) => texte.split(/, | & | feat\. /);
const grandePochette = (url) => url.replace("100x100bb", "400x400bb");

/** Reprises et imitations : jamais. Le nom de l’album trahit souvent les compilations « à la manière de ». */
const REPRISE = /karaok|tribute|hommage|\bcovers?\b|made famous|in the style|originally performed|re-?record|playback|instrumental version|workout|lullab|8-?bit|music box|ringtone|as made|nightcore|sped up|slowed/i;
/** Versions dérivées du même artiste : refusées aussi, sauf demande expresse (`version`). */
const DERIVEE = /remix|\bmix\b|\blive\b|en direct|en concert|piano|acousti|unplugged|demo\b|symphoni|orchestral|a ?cappella|instrumental|medley|version (?:20\d\d|française|anglaise|espagnole)|(?:french|spanish|english|extended|vacation|alternate|alternative|club|dance|session|new|taylor.s) version|\bedit\b(?<!radio edit)|reprise|bonus|commentary/i;

/** Pourquoi ce résultat d’Apple ne convient pas à cette entrée, ou `null` s’il convient. */
function refus(e, r) {
  const nom = `${r.trackName} ${r.collectionName ?? ""}`;
  if (!r.previewUrl) return "pas d’extrait";
  if (REPRISE.test(`${nom} ${r.artistName}`)) return "reprise ou imitation";
  if (e.version) {
    if (!new RegExp(e.version, "i").test(r.trackName)) return "pas la version demandée";
  } else if (DERIVEE.test(r.trackName) || /\blive\b|en concert|unplugged|remix(es)?\b/i.test(r.collectionName ?? "")) return "version dérivée";
  const noms = [artistesDe(e.artiste)[0], ...(e.apple ?? [])].map(cle);
  if (!noms.some((n) => ` ${cle(r.artistName)} `.includes(` ${n} `))) return `autre artiste (${r.artistName})`;
  if (!e.id && !titresDe(e).some((t) => { const n = cle(r.trackName.replace(/\s+-\s+.*$/, "")); return n === t || n.replace(/ /g, "") === t.replace(/ /g, ""); })) return `autre titre (${r.trackName})`;
  const s = (r.trackTimeMillis ?? 0) / 1000;
  if (s < (e.oeuvre ? 20 : 100) || s > 540) return `durée ${Math.round(s)} s`;
  return null;
}
const titresDe = (e) => [e.titre, ...(e.titres ?? [])].map(cle);
/** Parenthèses sans conséquence : la même musique, seulement remasterisée ou présentée autrement. */
const ANODINE = /^[([]\s*(?:\d{4} )?(?:remaster(?:ed|isé)?.*|radio edit|album version|single version|version originale|original.*|feat.*|avec .*|with .*|from .*|de ["«“].*|extrait.*|bande originale.*|g[ée]n[ée]rique.*)$/i;
/** Suspect sans être refusé : une parenthèse inconnue, ou un autre artiste cité d’abord (souvent un remix). On préfère le même titre sans cela. */
function suspect(e, r) {
  const permis = [e.titre, ...(e.titres ?? [])].join(" ").toLowerCase();
  const parentheses = (r.trackName.match(/[([][^)\]]*[)\]]/g) ?? []).some((p) => !ANODINE.test(p) && !permis.includes(p.toLowerCase()));
  const premier = [artistesDe(e.artiste)[0], ...(e.apple ?? [])].some((n) => cle(r.artistName).startsWith(cle(n)));
  return Number(parentheses) + Number(!premier);
}
const annee = (r) => Number((r.releaseDate ?? "").slice(0, 4)) || null;
const mediane = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];

/** Les morceaux choisis par identifiant, demandés par paquets : un appel pour cent. */
const connus = new Map();
async function parIds(ids) {
  for (let i = 0; i < ids.length; i += 100) {
    const rep = await apple(`https://itunes.apple.com/lookup?id=${ids.slice(i, i + 100).join(",")}&country=fr&entity=song`);
    for (const r of rep.results) if (r.trackId) connus.set(r.trackId, r);
  }
}

/** Le meilleur résultat d’Apple pour cette entrée : version d’origine, sortie la plus ancienne. */
async function trouver(e) {
  if (e.id) {
    const r = connus.get(e.id);
    const non = r ? refus(e, r) : "identifiant inconnu d’Apple en France";
    return non ? { non } : { r, vus: [r] };
  }
  const raisons = new Map();
  const premier = artistesDe(e.artiste)[0];
  for (const terme of new Set([`${e.apple?.[0] ?? premier} ${e.titre}`, `${premier} ${(e.titres ?? [])[0] ?? e.titre.replace(/\([^)]*\)/g, "")}`])) {
    const rep = await apple(`https://itunes.apple.com/search?term=${encodeURIComponent(terme.trim())}&entity=song&country=fr&limit=50`);
    const bons = [];
    for (const r of rep.results) {
      const non = refus(e, r);
      if (non) raisons.set(non, (raisons.get(non) ?? 0) + 1);
      else bons.push(r);
    }
    if (!bons.length) continue;
    // Une version bien plus courte ou plus longue que les autres n’est pas celle que tout le monde a dans la tête.
    const m = mediane(bons.map((r) => r.trackTimeMillis));
    const proches = bons.filter((r) => Math.abs(r.trackTimeMillis - m) <= 0.2 * m);
    proches.sort((a, b) => suspect(e, a) - suspect(e, b) || (a.releaseDate ?? "9").localeCompare(b.releaseDate ?? "9"));
    return { r: proches[0], vus: bons };
  }
  return { non: [...raisons].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${k} ×${n}`).join(", ") || "aucun résultat" };
}

const ecrire = (id, nom, morceaux) => {
  const lignes = morceaux.map((m) => `  ${JSON.stringify(m)},`).join("\n");
  writeFileSync(
    join(DOSSIER, `${id}.ts`),
    `// Généré par scripts/blind-test-catalogue.mjs le ${new Date().toISOString().slice(0, 10)}, à partir de scripts/blind-test-listes/${id}.json : ne pas modifier à la main.
// Chaque morceau a été retrouvé chez Apple : bon artiste, extrait présent, version d’origine.
import type { MorceauBlindTest } from "./types.js";

export const ${nom}: readonly MorceauBlindTest[] = [
${lignes}
];
`,
  );
};
const nomVariable = (id) => `MORCEAUX_${id.toUpperCase().replace(/-/g, "_")}`;

mkdirSync(DOSSIER, { recursive: true });
for (const liste of aFaire) {
  const donnees = JSON.parse(readFileSync(join(LISTES, `${liste}.json`), "utf8"));
  const morceaux = [];
  const retires = [];
  const dates = [];
  await parIds(Object.values(donnees.categories).flat().map((e) => e.id).filter(Boolean));
  for (const [categorie, entrees] of Object.entries(donnees.categories)) {
    for (const e of entrees) {
      const nom = `${categorie} : ${e.oeuvre ? `${e.oeuvre} (${e.artiste}, ${e.titre})` : `${e.artiste}, ${e.titre}`}`;
      const { r, non, vus } = await trouver(e);
      if (!r) {
        retires.push(`${nom} : ${non}`);
        continue;
      }
      // L’année écrite dans la liste fait foi à l’écran (« Année : 2013 ») : on signale tout écart avec la première sortie connue d’Apple.
      const premiere = Math.min(...vus.map(annee).filter(Boolean));
      if (!e.oeuvre && Math.abs(premiere - e.annee) > 1) dates.push(`${nom} : liste ${e.annee}, Apple ${premiere}`);
      const autres = [...(e.apple ?? []), ...(e.alias ?? [])];
      morceaux.push({
        id: String(r.trackId),
        categorie,
        niveau: e.niveau,
        titre: typo(e.titre),
        ...(e.titres ? { autresTitres: e.titres.map((t) => typo(t)) } : {}),
        artiste: typo(e.artiste),
        ...(autres.length ? { autresArtistes: autres.map((t) => typo(t)) } : {}),
        annee: e.annee,
        ...(e.oeuvre ? { oeuvre: typo(e.oeuvre) } : {}),
        ...(e.oeuvres ? { autresOeuvres: e.oeuvres.map(typo) } : {}),
        extrait: r.previewUrl,
        pochette: grandePochette(r.artworkUrl100),
      });
      console.log(`  ok ${nom} → ${r.artistName}, ${r.trackName} [${r.collectionName}] ${annee(r)}, ${Math.round(r.trackTimeMillis / 1000)} s`);
    }
  }
  ecrire(liste, nomVariable(liste), morceaux);
  console.log(`${liste} : ${morceaux.length} morceaux retrouvés sur ${morceaux.length + retires.length}`);
  if (retires.length) console.log(`  Retirés :\n    ${retires.join("\n    ")}`);
  if (dates.length) console.log(`  Années à contrôler :\n    ${dates.join("\n    ")}`);
}

// Index : les listes qui existent encore. Un module sans liste (ancienne version) est supprimé.
const GARDES = new Set(["index", "types", "categories", ...toutes]);
for (const f of readdirSync(DOSSIER)) if (f.endsWith(".ts") && !GARDES.has(f.replace(/\.ts$/, ""))) rmSync(join(DOSSIER, f));
const presents = toutes.filter((id) => existsSync(join(DOSSIER, `${id}.ts`)));
writeFileSync(
  join(DOSSIER, "index.ts"),
  `// Généré par scripts/blind-test-catalogue.mjs : ne pas modifier à la main.
import type { MorceauBlindTest } from "./types.js";
${presents.map((id) => `import { ${nomVariable(id)} } from "./${id}.js";`).join("\n")}

export { CATEGORIES_BLIND_TEST, type IdCategorieBlindTest } from "./categories.js";
export type { MorceauBlindTest } from "./types.js";

export const MORCEAUX_BLIND_TEST: readonly MorceauBlindTest[] = [${presents.map((id) => `...${nomVariable(id)}`).join(", ")}];
`,
);
console.log(`Index : ${presents.join(", ")}`);
