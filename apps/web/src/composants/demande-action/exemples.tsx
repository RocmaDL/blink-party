import type { Exemple } from "../types";
import { PionJoueur } from "../pion-joueur/PionJoueur";
import { DemandeAction } from "./DemandeAction";

export const exemples: Exemple[] = [
  {
    nom: "Oui ou non",
    surface: "telephone",
    variante: "ample",
    Rendu: ({ joueur }) => (
      <DemandeAction
        phrase="Tu passes devant la Serre."
        detail="On y achète une Graine, 5 pièces."
        visuel={<PionJoueur joueur={joueur} taille={96} />}
        principal={{ libelle: "Entrer", surAppui: () => undefined }}
        secondaire={{ libelle: "Passer", surAppui: () => undefined }}
      />
    ),
  },
  {
    nom: "Avec du contenu",
    surface: "telephone",
    variante: "serree",
    Rendu: ({ joueurs }) => (
      <DemandeAction variante="serree" phrase="Qui vises-tu ?" secondaire={{ libelle: "Le garder", surAppui: () => undefined }}>
        <div>{joueurs.slice(0, 3).map((j) => <PionJoueur key={j.id} joueur={j} />)}</div>
      </DemandeAction>
    ),
  },
];
