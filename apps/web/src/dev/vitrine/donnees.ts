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
  const fonds = { outremer: valeurs["--c-outremer"] ?? "", nuit: valeurs["--c-nuit"] ?? "" };
  return {
    jetons: jetons.map((j) => {
      const finale = resoudre(j.nom, valeurs);
      const sur = (fond: string) => {
        const c = contraste(finale, fond);
        return c === null ? null : Math.round(c * 100) / 100;
      };
      return { ...j, finale, contrastes: { outremer: sur(fonds.outremer), nuit: sur(fonds.nuit) }, fiche: FICHES[j.nom] ?? null };
    }),
    fichiers: inventaire(racine).map((f) => ({ ...f, fiche: ficheDe(f.chemin) })),
    fichesIcones: Object.fromEntries(Object.entries(FICHES).filter(([cle]) => cle.startsWith("icone:"))),
    ecrans: Object.entries(SCENARIOS).map(([id, s]) => ({ id, type: s.type, titre: s.titre, famille: familleScenario(id) })),
  };
}
