// Branche sur le banc de conformité les règles de DESIGN.md vérifiables côté web (texte télé ≥ 36 px, boutons ≥ 48 px,
// jaune réservé au Blink, mouvement en transform/opacity) : le même contrôle que `npm test -w apps/web`
// (apps/web/src/mini-jeux/design.ts), appliqué au dossier web du jeu s’il existe.
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import { formater, verifierDossier } from "../../../web/src/mini-jeux/design.js";
import { verificationsSupplementaires } from "./banc.js";

const WEB = join(dirname(fileURLToPath(import.meta.url)), "../../../web");

export function brancherDesignWeb(): void {
  verificationsSupplementaires.push((module) => {
    it("respecte les règles de DESIGN.md vérifiables dans son code web", () => {
      const id = module.declaration.id;
      // Jeux de production : src/mini-jeux/<id>/ ; exemples de la documentation : exemples/<id sans « exemple- »>/.
      // La télé Godot (exemple-cibles-godot, dossier exemples/godot-cibles) n’est volontairement pas contrôlée : c’est un export
      // Godot (wasm), sans DOM écrit à la main ; le nom du dossier ne correspond d’ailleurs pas à l’id, donc il est ignoré.
      const exemple = join(WEB, "exemples", id.replace(/^exemple-/, ""));
      // Tout le dossier des mini-jeux est lu, pour voir le code repris d’un autre jeu ; on ne garde que ce qui touche celui-ci.
      const problemes = [
        ...verifierDossier(join(WEB, "src/mini-jeux"), WEB).filter((p) => `${p.fichier} ${p.message}`.includes(`${id}/`)),
        ...(existsSync(exemple) ? verifierDossier(exemple, WEB) : []),
      ];
      expect(problemes, `\n${formater(problemes)}`).toEqual([]);
    });
  });
}
