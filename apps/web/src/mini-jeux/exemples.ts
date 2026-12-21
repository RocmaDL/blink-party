// Mini-jeux d’EXEMPLE côté web, uniquement pour le développement (voir index.ts et docs/mini-jeux/README.md).
// L’iframe est servie par la route de développement /dev/exemples (apps/web/exemples/), absente du build de production.
import type { ModuleMiniJeu } from "./types";
import { modulePourManifeste } from "./rendu";

const cibles = modulePourManifeste({
  tele: { type: "iframe", url: "/dev/exemples/cibles/index.html", titre: "Cibles, écran de la télé" },
  telephone: { type: "iframe", url: "/dev/exemples/cibles/index.html", titre: "Cibles, écran du téléphone" },
});

// Même jeu, mais l’écran de la télé est un export Godot (bash outils/mini-jeu-godot/exporter.sh), le téléphone la page HTML.
const ciblesGodot = modulePourManifeste({
  tele: { type: "iframe", url: "/dev/exemples/godot-cibles/index.html", titre: "Cibles, écran de la télé (Godot)", delaiPretMs: 30_000 },
  telephone: { type: "iframe", url: "/dev/exemples/cibles/index.html", titre: "Cibles, écran du téléphone" },
});

export const MINI_JEUX_EXEMPLES: Record<string, ModuleMiniJeu> = {
  "exemple-cibles": cibles,
  "exemple-cibles-godot": ciblesGodot,
};
