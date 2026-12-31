// Un film, image par image : la scène (React) devient du SVG, que sharp dessine. Pas de navigateur.
//   node moteur/lancer.mjs <id> --planche [n] [--a 1.2,3.4]   planche de contrôle (JPEG) dans ~/.cache/blinkparty-films/planches
//   node moteur/lancer.mjs <id> --reperes                     durée, voix, musique et bruitages, pour son.py
//   node moteur/lancer.mjs <id> --rendre                      images et encodage : <id>-muet.mp4
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import { FILMS } from "../scenes";
import { chargerLettres, H, IMAGES, IMAGES_VOULUES, L, Paupieres, poserSol, RESOUDRE, SOL } from "./dessins";
import { av, FERMETURE, Montage, OUVERTURE } from "./temps";

const RACINE = process.env["BLINK_RACINE"]!, CACHE = join(homedir(), ".cache/blinkparty-films"), VOIX = join(homedir(), ".cache/blinkparty-voix");
const [id = "", ...options] = process.argv.slice(2);
const valeur = (n: string) => { const i = options.indexOf(n); return i >= 0 ? options[i + 1] : undefined; };
const lire = (f: string, defaut?: unknown) => (existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : defaut);

const def = FILMS[id];
if (!def) { console.error(`Film inconnu : ${id}. Au choix : ${Object.keys(FILMS).join(", ")}`); process.exit(1); }

// ---------- Matière ----------
chargerLettres(lire(join(RACINE, "outils/films/lettres.json")));
poserSol(def.sol);

/** Le fichier de voix d’une réplique : film à part, ou réplique du jeu. */
export function fichierVoix(cle: string): string | null {
  const f = cle.startsWith("film.") ? join(VOIX, "films", `${cle}.wav`) : join(RACINE, "apps/web/public/voix", `${cle}.ogg`);
  return existsSync(f) ? f : null;
}
const textes = lire(join(RACINE, "outils/voix/repliques.json")) as Record<string, string>;
type Dites = Record<string, { texte: string; ms?: number }>;
/** Durées et mots du dernier montage : de quoi redessiner un film sans ses voix (monter.sh --images). */
const reperes = lire(join(RACINE, "outils/films/reperes.json")) as { durees: Dites; mots: Record<string, { mot: string; debut: number }[]> };
const dites: Dites = { ...lire(join(RACINE, "packages/shared/src/voix.json"), {}), ...lire(join(VOIX, "films.json"), {}) };
const durees: Record<string, number> = {};
for (const cle of def.voix) { const d = fichierVoix(cle) ? dites[cle] : reperes.durees[cle]; if (d?.ms && d.texte === textes[cle]) durees[cle] = d.ms / 1000; }
const m = new Montage(def, textes, durees, { ...reperes.mots, ...lire(join(CACHE, "mots.json"), {}) });

// ---------- Une image ----------
async function chargerImages(): Promise<void> {
  for (const nom of [...IMAGES_VOULUES]) {
    // « planche.webp#3/9 » : la 4e image d’une planche de neuf.
    const [fichier = "", part] = nom.split("#");
    const f = fichier.startsWith("ecrans/") ? join(RACINE, "outils/films", fichier) : join(RACINE, "apps/web/public", fichier);
    if (!existsSync(f)) throw new Error(`image absente : ${f}`);
    let s = sharp(f, f.endsWith(".svg") ? { density: 216 } : {});
    let { width = 1, height = 1, hasAlpha } = await s.metadata();
    if (part) { const [i = 0, sur = 1] = part.split("/").map(Number); width = Math.round(width / sur); s = s.extract({ left: i * width, top: 0, width, height }); }
    const o = hasAlpha ? await s.png().toBuffer() : await s.jpeg({ quality: 94, chromaSubsampling: "4:4:4" }).toBuffer();
    IMAGES[nom] = { url: `data:image/${hasAlpha ? "png" : "jpeg"};base64,${o.toString("base64")}`, l: width, h: height };
    IMAGES_VOULUES.delete(nom);
  }
}
const versAttribut = (s: string) => s
  .replace(/ style="([^"]*)"/g, (_, css: string) => { const x = /transform:\s*([^;]+)/.exec(css)?.[1]; return x ? ` transform="${x.replace(/px|deg/g, "")}"` : ""; })
  // La bombe du jeu : sa rougeur et sa flamme viennent d’ordinaire de la feuille de style.
  .replace(/<g class="bombe-(\d+)-(-?\d+)">([\s\S]*?)<\/svg>/g, (_, rouge: string, f: string, c: string) => `<g>${c.replace('class="cvs-bombe__rouge"', `opacity="${+rouge / 100}"`).replace('class="cvs-flamme"', `transform="translate(0 14) rotate(${+f / 10}) scale(${1 + +f / 900}) translate(0 -14)"`)}</svg>`)
  .replaceAll('width="1em" height="1em"', 'width="100%" height="100%"')
  .replace(/<svg(?![^>]*overflow=)/g, '<svg overflow="visible"');
async function svg(t: number, largeur: number): Promise<Buffer> {
  const fermeture = av(t, m.fin, FERMETURE - 0.08, "entree");
  const dessiner = () => renderToStaticMarkup(<>{def!.scene(t, m)}<Paupieres ouvert={Math.min(av(t, 0.04, OUVERTURE, "douce"), 1 - fermeture)} /></>);
  let corps = dessiner();
  while (IMAGES_VOULUES.size) { await chargerImages(); corps = dessiner(); }
  corps = RESOUDRE(versAttribut(corps));
  const faux = corps.search(/[\s(",]NaN/);
  if (faux >= 0) console.warn(`NaN à ${t.toFixed(2)} s : ${corps.slice(Math.max(0, faux - 120), faux + 20)}`);
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${largeur}" height="${(largeur * H) / L}" viewBox="0 0 ${L} ${H}"><rect width="${L}" height="${H}" fill="${SOL.vif}"/>${corps}</svg>`);
}
const dessiner = async (t: number, l: number) => sharp(await svg(t, l), { unlimited: true, density: 72 }).flatten({ background: SOL.vif });

// ---------- Sorties ----------
mkdirSync(join(CACHE, "planches"), { recursive: true });
if (options.includes("--planche")) {
  const l = Number(valeur("--large") ?? 480), h = Math.round((l * H) / L), col = Number(valeur("--col") ?? 3), n = Number(valeur("--planche")) || 12;
  const instants = valeur("--a")?.split(",").map(Number) ?? Array.from({ length: n }, (_, i) => +(((i + 0.5) / n) * m.duree).toFixed(2));
  const cases = [];
  for (const t of instants) cases.push(await (await dessiner(t, l)).png().toBuffer());
  const rangs = Math.ceil(cases.length / col), f = join(CACHE, "planches", `${valeur("--nom") ?? id}.jpg`);
  await sharp({ create: { width: col * (l + 6), height: rangs * (h + 6), channels: 3, background: "#777" } }).composite(cases.map((input, i) => ({ input, left: 3 + (i % col) * (l + 6), top: 3 + Math.floor(i / col) * (h + 6) }))).jpeg({ quality: 84 }).toFile(f);
  console.log(`${f} — durée ${m.duree.toFixed(2)} s, instants ${instants.join(" ")}`);
  console.log(m.r.map((r, i) => `${i + 1}: ${r.a.toFixed(2)}–${r.b.toFixed(2)}`).join("  "), `fin ${m.fin.toFixed(2)}`);
} else if (options.includes("--reperes")) {
  const manquantes = def.voix.filter((c) => !fichierVoix(c) || !durees[c]);
  writeFileSync(join(CACHE, `${id}-reperes.json`), JSON.stringify({ id, titre: id, duree: m.duree, fin: m.fin, musique: def.musique, voix: m.r.map((r) => ({ cle: r.cle, t: r.a, fin: r.b, fichier: durees[r.cle] ? fichierVoix(r.cle) : null })), sons: def.sons(m).sort((a, b) => a.t - b.t) }, null, 1));
  console.log(`${id} : ${m.duree.toFixed(2)} s, ${manquantes.length ? `voix manquante : ${manquantes.join(", ")}` : "voix complète"}`);
} else if (options.includes("--rendre")) {
  const n = Math.round(m.duree * 30), f = join(CACHE, `${id}-muet.mp4`), debut = Date.now();
  // 4 Mo au plus par film, son compris (128 kbit/s) : le débit dépend donc de la durée.
  const debit = Math.min(2200, Math.floor((3.6e6 * 8) / m.duree / 1000 - 128));
  const ff = spawn("ffmpeg", ["-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", `${L}x${H}`, "-r", "30", "-i", "-", "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "19", "-maxrate", `${debit}k`, "-bufsize", `${debit * 2}k`, "-g", "60", "-tune", "animation", "-profile:v", "high", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-threads", "4", f], { stdio: ["pipe", "inherit", "inherit"] });
  const fini = new Promise<void>((ok, ko) => ff.on("close", (c) => (c ? ko(new Error(`ffmpeg : ${c}`)) : ok())));
  // Quelques images d’avance, dessinées en même temps, écrites dans l’ordre.
  const avance = 5, file: Promise<Buffer>[] = [];
  const image = async (i: number) => (await dessiner(i / 30, L)).raw().toBuffer();
  for (let i = 0; i < n; i++) {
    file.push(image(i));
    if (file.length > avance || i === n - 1) for (const p of i === n - 1 ? file.splice(0) : [file.shift()!]) if (!ff.stdin.write(await p)) await new Promise((ok) => ff.stdin.once("drain", ok));
  }
  ff.stdin.end();
  await fini;
  console.log(`${f} : ${n} images en ${Math.round((Date.now() - debut) / 1000)} s`);
}
