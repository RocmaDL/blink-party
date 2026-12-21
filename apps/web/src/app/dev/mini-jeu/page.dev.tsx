import { ListeMiniJeux } from "../../../dev/ListeMiniJeux";

// Page de développement : le fichier ne porte l’extension « dev.tsx » que hors production (next.config.ts), donc la
// route n’existe pas dans le build de production.
export default function PageListeMiniJeux() {
  return <ListeMiniJeux />;
}
