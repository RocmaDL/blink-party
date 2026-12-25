// Compare le catalogue de « Mème pas peur » à la liste publique d’Imgflip, et vérifie que chaque fichier répond.
// Il n’écrit rien et n’ajoute rien : un nouveau modèle se regarde d’abord, puis s’ajoute à la main dans
// apps/server/src/mini-jeux/meme-pas-peur-modeles.ts, ou dans scripts/meme-pas-peur-ecartes.json avec la raison.
//
//   node scripts/meme-pas-peur-modeles.mjs            compare la liste et vérifie chaque adresse
//   node scripts/meme-pas-peur-modeles.mjs --liste    compare seulement la liste
import { readFileSync } from "node:fs";

const racine = new URL("..", import.meta.url);
const lire = (chemin) => readFileSync(new URL(chemin, racine), "utf8");
const catalogue = [...lire("apps/server/src/mini-jeux/meme-pas-peur-modeles.ts").matchAll(/^ {2}\{ id: "(\d+)", nom: ("(?:[^"\\]|\\.)*"), fichier: "([^"]+)", largeur: (\d+), hauteur: (\d+), boites: (\d+)/gm)].map(
  ([, id, nom, fichier, largeur, hauteur, boites]) => ({ id, nom: JSON.parse(nom), fichier, largeur: +largeur, hauteur: +hauteur, boites: +boites }),
);
if (catalogue.length === 0) throw new Error("Catalogue illisible : la forme de meme-pas-peur-modeles.ts a changé.");
const ecartes = JSON.parse(lire("scripts/meme-pas-peur-ecartes.json"));

async function liste(type) {
  const reponse = await fetch(`https://api.imgflip.com/get_memes?type=${type}`);
  const corps = await reponse.json();
  if (!corps.success) throw new Error(`Imgflip refuse la liste « ${type} » : ${corps.error_message}`);
  return corps.data.memes;
}

const enLigne = new Map([...(await liste("gif")), ...(await liste("image"))].map((m) => [m.id, m]));
let soucis = 0;
const dire = (titre, lignes) => {
  console.log(`\n${titre} : ${lignes.length}`);
  for (const l of lignes) console.log(`  ${l}`);
};

dire(
  "Changés chez Imgflip, à corriger dans le catalogue",
  catalogue.flatMap((m) => {
    const e = enLigne.get(m.id);
    if (!e) return [];
    const ecarts = [
      [m.fichier, e.url.split("/").at(-1)],
      [m.largeur, e.width],
      [m.hauteur, e.height],
      [m.boites, e.box_count],
    ].filter(([ici, la]) => ici !== la);
    if (ecarts.length > 0) soucis++;
    return ecarts.length > 0 ? [`${m.id} ${m.nom} : ${ecarts.map(([ici, la]) => `${ici} → ${la}`).join(", ")}`] : [];
  }),
);
dire("Sortis des 200 plus connus (encore utilisables si le fichier répond)", catalogue.filter((m) => !enLigne.has(m.id)).map((m) => `${m.id} ${m.nom}`));
const connus = new Set([...catalogue.map((m) => m.id), ...Object.keys(ecartes)]);
dire("Nouveaux, à regarder avant de les ajouter ou de les écarter", [...enLigne.values()].filter((m) => !connus.has(m.id)).map((m) => `${m.id} ${m.name} (${m.box_count} zone(s)) ${m.url}`));

if (!process.argv.includes("--liste")) {
  const morts = [];
  for (const m of catalogue) {
    const reponse = await fetch(`https://i.imgflip.com/${m.fichier}`, { method: "HEAD" }).catch((e) => ({ ok: false, status: e.message }));
    if (!reponse.ok) morts.push(`${m.id} ${m.nom} : ${reponse.status}`);
  }
  soucis += morts.length;
  dire(`Fichiers qui ne répondent pas, sur ${catalogue.length}`, morts);
}
process.exitCode = soucis > 0 ? 1 : 0;
