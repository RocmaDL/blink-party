#!/usr/bin/env node
// Catalogues du mini-jeu « Blind test » : des listes de titres avec l’extrait de 30 s de chacun (hébergé par Apple).
// Sources publiques, sans clé :
//   - classements Apple Music par pays (flux RSS « most-played ») ;
//   - API iTunes Lookup (par identifiant) et Search (par artiste et titre), champ previewUrl ;
//   - listes figées dans scripts/blind-test-listes/*.json (extraites de Wikipédia, source dans chaque fichier).
// Chaque catalogue devient un module TypeScript de apps/server/src/mini-jeux/blind-test-catalogues/ : le mini-jeu
// n’ouvre aucune connexion en partie.
//
//   npm run blind-test:catalogue                       # tous les catalogues
//   npm run blind-test:catalogue -- top-fr top-monde   # seulement ceux-là (les autres fichiers restent)
//
// Conditions d’usage des extraits à relire avant toute diffusion publique (ils servent d’abord à présenter les titres).

import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ICI = dirname(fileURLToPath(import.meta.url));
const DOSSIER = resolve(join(ICI, "..", "apps", "server", "src", "mini-jeux", "blind-test-catalogues"));
const LISTES = join(ICI, "blind-test-listes");

/** Pays agrégés pour le « top monde » : Apple ne publie pas de classement mondial. */
const PAYS_MONDE = ["us", "gb", "de", "fr", "br", "mx", "jp", "kr", "es", "it", "ca", "au", "in", "nl", "se", "pl", "tr", "za", "ar", "id"];

const CATALOGUES = {
  "top-fr": { nom: "Top 100 France", type: "classement", pays: ["fr"], taille: 100 },
  "top-monde": { nom: "Top 100 monde", type: "classement", pays: PAYS_MONDE, taille: 100 },
  "tous-temps-monde": { nom: "Tubes de tous les temps (monde)", type: "liste", fichier: "tous-temps-monde.json" },
  "tous-temps-france": { nom: "Tubes de tous les temps (France)", type: "liste", fichier: "tous-temps-france.json" },
};

const demandes = process.argv.slice(2);
for (const id of demandes) {
  if (!CATALOGUES[id]) {
    console.error(`Catalogue inconnu : ${id}. Connus : ${Object.keys(CATALOGUES).join(", ")}`);
    process.exit(1);
  }
}
const aFaire = demandes.length ? demandes : Object.keys(CATALOGUES);

const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

async function json(url, essais = 3) {
  for (let i = 1; ; i++) {
    const r = await fetch(url, { headers: { "User-Agent": "blink-party-catalogue" } });
    if (r.ok) return r.json();
    // L’API Search d’iTunes limite le débit (environ 20 appels par minute) : on patiente puis on réessaie.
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

/** Retire les mentions qui trahissent ou alourdissent le titre : « (feat. …) », « [From …] », « - Remix ». */
function titreNet(titre) {
  return typo(
    titre
      .replace(/\s*[([][^)\]]*[)\]]/g, "")
      .replace(/\s+-\s+.*$/, "")
      .trim(),
  );
}

/** Forme de comparaison : minuscules, sans accents, sans ponctuation ni parenthèses. */
function cle(texte) {
  return texte
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s*[([][^)\]]*[)\]]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const grandePochette = (url) => url.replace("100x100bb", "400x400bb");

/** Invités cités dans le titre brut : « Criminel (feat. SDM) » → ["SDM"]. Ils comptent comme l’artiste en jeu. */
function invitesDuTitre(nom) {
  const invites = [];
  for (const m of nom.matchAll(/[([](?:feat\.?|ft\.?|featuring|with|avec)\s+([^)\]]+)[)\]]/gi)) {
    for (const n of m[1].split(/,|&| and | et /i)) if (n.trim()) invites.push(typo(n.trim()));
  }
  return invites;
}

// ---------- Classements Apple Music ----------

async function classement({ pays, taille }) {
  // Points à la Borda : 1er = taille points, dernier = 1 point, additionnés sur tous les pays.
  const points = new Map();
  const infos = new Map();
  for (const p of pays) {
    let flux;
    try {
      flux = await json(`https://rss.marketingtools.apple.com/api/v2/${p}/music/most-played/100/songs.json`);
    } catch (e) {
      console.warn(`  ${p} ignoré : ${e.message}`);
      continue;
    }
    flux.feed.results.forEach((r, i) => {
      points.set(r.id, (points.get(r.id) ?? 0) + (100 - i));
      if (!infos.has(r.id)) infos.set(r.id, { ...r, pays: p });
    });
  }
  const ordre = [...points.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);

  // Lookup par lots de 50 : d’abord dans la boutique française, puis dans celle du pays d’origine pour le reste.
  const details = new Map();
  const chercher = async (ids, boutique) => {
    for (let i = 0; i < ids.length; i += 50) {
      const rep = await json(`https://itunes.apple.com/lookup?id=${ids.slice(i, i + 50).join(",")}&country=${boutique}&entity=song`);
      for (const r of rep.results) if (r.wrapperType === "track" && r.previewUrl) details.set(String(r.trackId), r);
    }
  };
  const candidats = ordre.slice(0, Math.round(taille * 1.5));
  await chercher(candidats, "fr");
  const parPays = new Map();
  for (const id of candidats) {
    if (details.has(id)) continue;
    const p = infos.get(id).pays;
    if (p === "fr") continue;
    parPays.set(p, [...(parPays.get(p) ?? []), id]);
  }
  for (const [p, ids] of parPays) await chercher(ids, p);

  const morceaux = [];
  const ecartes = [];
  const titresVus = new Set();
  for (const id of candidats) {
    if (morceaux.length >= taille) break;
    const r = infos.get(id);
    const d = details.get(id);
    if (!d) {
      ecartes.push(`${r.artistName} — ${r.name} (pas d’extrait)`);
      continue;
    }
    // Un même titre peut porter deux identifiants selon les pays (version, réédition) : on garde le mieux classé.
    const k = cle(titreNet(r.name));
    if (titresVus.has(k)) continue;
    titresVus.add(k);
    const morceau = { id, titre: titreNet(r.name), artiste: typo(r.artistName), extrait: d.previewUrl, pochette: grandePochette(d.artworkUrl100 ?? r.artworkUrl100) };
    const invites = invitesDuTitre(r.name);
    morceaux.push(invites.length ? { ...morceau, invites } : morceau);
  }
  const source = pays.length === 1 ? `Apple Music, classement « most-played » (${pays[0].toUpperCase()})` : `Apple Music, classements « most-played » de ${pays.length} pays agrégés (${pays.join(", ")})`;
  return { morceaux, ecartes, source };
}

// ---------- Listes figées (Wikipédia), retrouvées par l’API Search ----------

const MOTS_A_EVITER = /karaok|tribute|cover|instrumental|made famous|in the style|originally performed|re-?record/i;
/** Versions dérivées, gardées seulement faute de mieux. */
const VERSIONS_DERIVEES = /remix|\bmix\b|\blive\b|piano|acoustic|acoustique|unplugged|clean|french version|version française|\bedit\b|radio mix|stars 80|symphonic|orchestral/i;

async function liste({ fichier }) {
  const donnees = JSON.parse(readFileSync(join(LISTES, fichier), "utf8"));
  const morceaux = [];
  const ecartes = [];
  for (const t of donnees.titres) {
    const artistePrincipal = cle(t.artiste.split(/,| and | & | featuring | feat\. | et /i)[0] ?? t.artiste);
    const titreCle = cle(t.titre);
    let trouve = null;
    for (const terme of [`${t.artiste} ${t.titre}`, `${artistePrincipal} ${t.titre}`]) {
      const rep = await json(`https://itunes.apple.com/search?term=${encodeURIComponent(terme)}&entity=song&country=fr&limit=25`);
      await attendre(3_100); // environ 20 appels par minute au plus
      // Parmi les résultats du bon artiste et du bon titre, la version d’origine : ni remix, ni live, ni reprise,
      // titre exact de préférence, puis la sortie la plus ancienne (les compilations viennent après l’original).
      const candidats = rep.results.filter((r) => {
        if (!r.previewUrl || MOTS_A_EVITER.test(`${r.trackName} ${r.collectionName ?? ""} ${r.artistName}`)) return false;
        const nom = cle(r.trackName);
        return (nom === titreCle || nom.startsWith(`${titreCle} `) || titreCle.startsWith(`${nom} `)) && cle(r.artistName).includes(artistePrincipal);
      });
      const note = (r) => (VERSIONS_DERIVEES.test(`${r.trackName} ${r.collectionName ?? ""}`) ? 10 : 0) + (cle(r.trackName) === titreCle ? 0 : 1);
      candidats.sort((a, b) => note(a) - note(b) || (a.releaseDate ?? "").localeCompare(b.releaseDate ?? ""));
      trouve = candidats[0] ?? null;
      if (trouve) break;
    }
    if (!trouve) {
      ecartes.push(`${t.artiste} — ${t.titre} (introuvable sur iTunes)`);
      continue;
    }
    morceaux.push({
      id: String(trouve.trackId),
      titre: titreNet(t.titre),
      artiste: typo(t.artiste.replace(/ featuring /i, " feat. ")),
      extrait: trouve.previewUrl,
      pochette: grandePochette(trouve.artworkUrl100),
    });
  }
  return { morceaux, ecartes, source: `${donnees.source} (liste extraite le ${donnees.extraitLe}), extraits iTunes` };
}

// ---------- Écriture ----------

function nomVariable(id) {
  return `CATALOGUE_${id.toUpperCase().replace(/-/g, "_")}`;
}

mkdirSync(DOSSIER, { recursive: true });
for (const id of aFaire) {
  const def = CATALOGUES[id];
  console.log(`${id} : ${def.nom}…`);
  const { morceaux, ecartes, source } = def.type === "classement" ? await classement(def) : await liste(def);
  // Titres distincts dans un catalogue (les propositions se reconnaissent au titre).
  const vus = new Set();
  const uniques = morceaux.filter((m) => {
    const k = cle(m.titre);
    if (vus.has(k)) {
      ecartes.push(`${m.artiste} — ${m.titre} (titre en double)`);
      return false;
    }
    vus.add(k);
    return true;
  });
  const contenu = `// Généré par scripts/blind-test-catalogue.mjs le ${new Date().toISOString().slice(0, 10)} : ne pas modifier à la main.
// Source : ${source}.
import type { CatalogueBlindTest } from "./types.js";

export const ${nomVariable(id)}: CatalogueBlindTest = ${JSON.stringify({ id, nom: def.nom, morceaux: uniques }, null, 2)};
`;
  writeFileSync(join(DOSSIER, `${id}.ts`), contenu);
  console.log(`  ${uniques.length} morceaux`);
  if (ecartes.length) console.log(`  Écartés (${ecartes.length}) :\n    ${ecartes.join("\n    ")}`);
}

// Index : tous les catalogues présents dans le dossier (y compris ceux non régénérés cette fois).
const presents = readdirSync(DOSSIER)
  .filter((f) => f.endsWith(".ts") && f !== "index.ts" && f !== "types.ts")
  .map((f) => f.replace(/\.ts$/, ""))
  .sort();
writeFileSync(
  join(DOSSIER, "index.ts"),
  `// Généré par scripts/blind-test-catalogue.mjs : ne pas modifier à la main.
import type { CatalogueBlindTest } from "./types.js";
${presents.map((id) => `import { ${nomVariable(id)} } from "./${id}.js";`).join("\n")}

export type { CatalogueBlindTest, MorceauBlindTest } from "./types.js";

export const CATALOGUES_BLIND_TEST: readonly CatalogueBlindTest[] = [${presents.map(nomVariable).join(", ")}];
`,
);
console.log(`Index : ${presents.join(", ")}`);
