// Sert à la vitrine (/dev/vitrine) les fichiers d’assets qui ne sont pas dans `public/` : modèles 3D et pictos de la télé
// Godot, SVG de la direction artistique. Liste blanche stricte de dossiers et d’extensions. Ce fichier n’existe pas dans
// le build de production (extension « dev.ts », voir next.config.ts).
import { readFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";

const RACINE = normalize(join(process.cwd(), "..", ".."));
const DOSSIERS = ["apps/plateau-godot/assets/modeles", "apps/plateau-godot/assets/pictos", "apps/plateau-godot/assets/tiers", "direction-artistique/assets"].map((d) => join(RACINE, d) + sep);
const TYPES: Record<string, string> = {
  ".glb": "model/gltf-binary",
  ".svg": "image/svg+xml",
  // Textures des kits tiers, référencées par leurs .glb (`Textures/colormap.png`).
  ".png": "image/png",
};

export async function GET(_requete: Request, { params }: { params: Promise<{ chemin: string[] }> }) {
  const { chemin } = await params;
  const fichier = normalize(join(RACINE, ...chemin));
  const type = TYPES[extname(fichier).toLowerCase()];
  if (!type || !DOSSIERS.some((d) => fichier.startsWith(d))) return new Response("Introuvable", { status: 404 });
  try {
    return new Response(new Uint8Array(await readFile(fichier)), {
      headers: { "Content-Type": type, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "sandbox" },
    });
  } catch {
    return new Response("Introuvable", { status: 404 });
  }
}
