// Sert les mini-jeux d’EXEMPLE (apps/web/exemples/) pour le développement. Ce fichier n’existe pas dans le build de
// production (extension « dev.ts », voir next.config.ts) : les exemples n’y sont ni compilés ni servis.
import { readFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";

const RACINE = join(process.cwd(), "exemples");
const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".wasm": "application/wasm",
  ".pck": "application/octet-stream",
};

export async function GET(_requete: Request, { params }: { params: Promise<{ chemin: string[] }> }) {
  const { chemin } = await params;
  const fichier = normalize(join(RACINE, ...chemin));
  const type = TYPES[extname(fichier).toLowerCase()];
  if (!fichier.startsWith(RACINE + sep) || !type) return new Response("Introuvable", { status: 404 });
  try {
    const contenu = await readFile(fichier);
    return new Response(new Uint8Array(contenu), {
      headers: {
        "Content-Type": type,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        // L’iframe sandbox n’a pas d’origine (« null ») : un jeu Godot charge son .wasm et son .pck avec fetch(), ce qui
        // exige un en-tête CORS. Ce sont des fichiers publics, sans cookie : « * » ne donne rien de plus.
        "Access-Control-Allow-Origin": "*",
        // Même si on ouvre la page hors du site, elle reste isolée (sans origine) comme dans l’iframe.
        "Content-Security-Policy": "sandbox allow-scripts",
      },
    });
  } catch {
    return new Response("Introuvable", { status: 404 });
  }
}
