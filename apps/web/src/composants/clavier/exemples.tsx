import type { Exemple } from "../types";
import { Icone } from "../icone/Icone";
import { Clavier } from "./Clavier";

const rien = () => undefined;

export const exemples: Exemple[] = [
  { nom: "Un mot en cours", surface: "telephone", Rendu: () => <Clavier peutEnvoyer={false} surLettre={rien} surEffacer={rien} surEnvoyer={rien} /> },
  {
    nom: "Des lettres à repérer, le mot peut partir",
    surface: "telephone",
    Rendu: () => <Clavier peutEnvoyer surLettre={rien} surEffacer={rien} surEnvoyer={rien} reperes={{ lettres: ["E", "K"], signe: <Icone nom="plus" />, dit: "à placer" }} />,
  },
];
