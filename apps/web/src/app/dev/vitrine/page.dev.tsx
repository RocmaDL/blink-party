import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SCENARIOS } from "../../../apercu/scenarios";
import { FICHES, ficheDe } from "../../../vitrine/fiches";
import { contraste, familleScenario, inventaire, lireJetons, resoudre } from "../../../vitrine/inventaire";
import { Vitrine, type DonneesVitrine } from "../../../vitrine/Vitrine";

// Page de développement : le fichier ne porte l’extension « dev.tsx » que hors production (next.config.ts), donc la
// route n’existe pas dans le build de production. Tout est relu sur le disque à chaque affichage.
export const dynamic = "force-dynamic";

export default function PageVitrine() {
  const racine = join(process.cwd(), "..", "..");
  const jetons = lireJetons(readFileSync(join(process.cwd(), "src/styles/tokens.css"), "utf8"));
  const valeurs = Object.fromEntries(jetons.map((j) => [j.nom, j.valeur]));
  const fonds = { outremer: valeurs["--c-outremer"] ?? "", nuit: valeurs["--c-nuit"] ?? "" };
  const donnees: DonneesVitrine = {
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
  return <Vitrine donnees={donnees} />;
}
