import type { Exemple } from "../types";
import { Message } from "./Message";

export const exemples: Exemple[] = [
  { nom: "Trouvé", surface: "telephone", variante: "succes", Rendu: () => <Message variante="succes">Titre trouvé{"\u00a0"}! +100</Message> },
  { nom: "À moitié", surface: "telephone", variante: "info", Rendu: () => <Message>C’est l’artiste{"\u00a0"}: +50, la moitié. Et le titre{"\u00a0"}?</Message> },
  { nom: "Raté", surface: "telephone", variante: "erreur", Rendu: () => <Message variante="erreur">«{"\u00a0"}presque{"\u00a0"}»{"\u00a0"}: non, essaie encore.</Message> },
  { nom: "Sur la télé", surface: "tele", variante: "erreur", Rendu: () => <Message variante="erreur">Touchez l’écran de la télé pour lancer le son.</Message> },
];
