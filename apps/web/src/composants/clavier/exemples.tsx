import type { Exemple } from "../types";
import { Icone } from "../icone/Icone";
import { Clavier } from "./Clavier";

const rien = () => undefined;

export const exemples: Exemple[] = [
  { nom: "Un mot en cours", surface: "telephone", variante: "lettres", Rendu: () => <Clavier peutEnvoyer={false} surLettre={rien} surEffacer={rien} surEnvoyer={rien} /> },
  {
    nom: "Des lettres à repérer, le mot peut partir",
    surface: "telephone",
    variante: "lettres",
    Rendu: () => <Clavier peutEnvoyer surLettre={rien} surEffacer={rien} surEnvoyer={rien} reperes={{ lettres: ["E", "K"], signe: <Icone nom="plus" />, dit: "à placer" }} />,
  },
  { nom: "Un nombre à envoyer", surface: "telephone", variante: "chiffres", Rendu: () => <Clavier variante="chiffres" peutEnvoyer surLettre={rien} surEffacer={rien} surEnvoyer={rien} /> },
];
