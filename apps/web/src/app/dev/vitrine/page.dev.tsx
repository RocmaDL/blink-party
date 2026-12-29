import { donneesVitrine } from "../../../dev/vitrine/donnees";
import { Vitrine } from "../../../dev/vitrine/Vitrine";

// Page de développement : le fichier ne porte l’extension « dev.tsx » que hors production (next.config.ts), donc la
// route n’existe pas dans le build de production. Tout est relu sur le disque à chaque affichage.
export const dynamic = "force-dynamic";

export default function PageVitrine() {
  return <Vitrine donnees={donneesVitrine()} onglet="ressources" />;
}
