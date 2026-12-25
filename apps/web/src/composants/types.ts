// Types communs de la bibliothèque de composants (voir README.md et CLAUDE.md dans ce dossier).
import type { ComponentType } from "react";
import type { JoueurPublic } from "@blink/shared";

export type Surface = "tele" | "telephone";

/** Ce qu’un composant a besoin de savoir d’un joueur : un `JoueurPublic` convient toujours. */
export type JoueurAffiche = Pick<JoueurPublic, "astre" | "couleur" | "pseudo"> & { id?: string; connecte?: boolean };

/** Fiche courte d’un composant : dans `<composant>/fiche.ts`. Le registre et le catalogue en sont tirés. */
export interface Fiche {
  /** Nom exporté, en PascalCase : le même que le fichier `.tsx`. */
  nom: string;
  famille: "action" | "saisie" | "temps" | "joueurs" | "structure" | "message" | "media";
  /** Une phrase : à quoi il sert. */
  role: string;
  surfaces: readonly Surface[];
  /** Chaque valeur de la prop `variante`, avec son usage. Vide si le composant n’a pas de variante. */
  variantes: Readonly<Record<string, string>>;
  /** États visibles : repos, appui, désactivé, attente, erreur… */
  etats: readonly string[];
  /** Quand ne pas le prendre, et quoi prendre à la place. */
  pasPour: string;
  /** Mots qu’un développeur chercherait. Ils servent aussi à repérer une copie dans un mini-jeu : rester précis. */
  motsCles: readonly string[];
}

/** Valeurs passées aux exemples : les mêmes noms que dans un mini-jeu, pour que le code se copie tel quel. */
export interface ContexteExemple {
  joueur: JoueurAffiche & { id: string };
  joueurs: (JoueurAffiche & { id: string })[];
  finA: number;
  maintenant: () => number;
}

export interface Exemple {
  nom: string;
  surface: Surface;
  /** Variante montrée, si le composant en a. */
  variante?: string;
  Rendu: ComponentType<ContexteExemple>;
}
