import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SCENARIOS } from "../../apercu/scenarios";
import { FICHES, ficheDe } from "./fiches";
import { contraste, familleScenario, inventaire, lireJetons, resoudre } from "./inventaire";
import type { DonneesVitrine } from "./Vitrine";

/** Tout ce qu’affiche la vitrine, relu sur le disque (côté serveur, à chaque affichage). */
export function donneesVitrine(): DonneesVitrine {
  const racine = join(process.cwd(), "..", "..");
  const jetons = lireJetons(readFileSync(join(process.cwd(), "src/styles/tokens.css"), "utf8"));
  const valeurs = Object.fromEntries(jetons.map((j) => [j.nom, j.valeur]));
  return {
    jetons: jetons.map((j) => {
      const finale = resoudre(j.nom, valeurs);
      const avec = (role: string) => contraste(finale, resoudre(role, valeurs));
      return { ...j, finale, contrastes: { encre: avec("--encre"), papier: avec("--papier") }, fiche: FICHES[j.nom] ?? null };
    }),
    fichiers: inventaire(racine).map((f) => ({ ...f, fiche: ficheDe(f.chemin) })),
    fichesIcones: Object.fromEntries(Object.entries(FICHES).filter(([cle]) => cle.startsWith("icone:"))),
    ecrans: Object.entries(SCENARIOS).map(([id, s]) => ({ id, type: s.type, titre: s.titre, famille: familleScenario(id) })),
  };
}
