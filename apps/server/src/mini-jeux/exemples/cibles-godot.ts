// EXEMPLE (rendu « iframe » Godot pour la télé) : le même jeu que `cibles.ts`, mais l’écran de la télé est dessiné par un
// export web Godot (outils/mini-jeu-godot/), le téléphone restant la page HTML. Côté serveur, rien ne change : un module
// ne sait pas ce qui le dessine. Seul l’identifiant et le nom diffèrent, pour que la page /dev/mini-jeu propose les deux.
import type { ModuleMiniJeu } from "../contrat.js";
import { cibles } from "./cibles.js";

export const ID_CIBLES_GODOT = "exemple-cibles-godot";

export const ciblesGodot: ModuleMiniJeu = {
  ...cibles,
  declaration: { ...cibles.declaration, id: ID_CIBLES_GODOT, nom: { fr: "Cibles, télé Godot (exemple)" }, etiquettes: ["réflexe", "exemple", "godot"] },
};
