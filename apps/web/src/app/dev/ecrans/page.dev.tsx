import { donneesVitrine } from "../../../dev/vitrine/donnees";
import { Vitrine } from "../../../dev/vitrine/Vitrine";

// Page de développement (voir /dev/vitrine) : tous les écrans de /apercu en vignettes.
export const dynamic = "force-dynamic";

export default function PageEcrans() {
  return <Vitrine donnees={donneesVitrine()} onglet="ecrans" />;
}
