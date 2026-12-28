import { Catalogue } from "../../../dev/Catalogue";

// Page de développement : le fichier ne porte l’extension « dev.tsx » que hors production (next.config.ts), donc la
// route n’existe pas dans le build de production.
export default function PageCatalogue() {
  return <Catalogue />;
}
