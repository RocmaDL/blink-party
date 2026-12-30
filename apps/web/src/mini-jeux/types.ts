import type { ComponentType } from "react";
import type { EtatPrive, EtatPublic, JoueurPublic } from "@blink/shared";
import type { VoixDuJeu } from "../lib/voix-regles";

/** Ce que reçoit la vue Télé d’un mini-jeu. */
export interface PropsMiniJeuTele {
  /** Dernière vue envoyée par le serveur (forme libre, propre à chaque mini-jeu) ; null avant la première. */
  vue: unknown;
  etat: EtatPublic;
  /** Heure du serveur, pour les comptes à rebours. */
  maintenant: () => number;
  /** Les téléphones commandent : la Télé n’envoie rien en général. */
  envoyer: (message: unknown) => void;
}

/** Ce que reçoit la vue téléphone d’un mini-jeu. */
export interface PropsMiniJeuTelephone {
  vue: unknown;
  etat: EtatPublic;
  prive: EtatPrive;
  joueur: JoueurPublic;
  maintenant: () => number;
  /** Envoie un message au module serveur du mini-jeu (message « miniJeu »). */
  envoyer: (message: unknown) => void;
}

/** Type de rendu déclaré pour chaque surface (voir `rendu.tsx`). */
export interface RenduDeclare {
  /** `godot` : une scène du plateau, déjà chargé ; `Tele` sert alors à l’intro, aux résultats et de secours. */
  tele: "react" | "iframe" | "godot";
  telephone: "react" | "iframe";
}

/** Les cinq sols de la télé (tokens.css). Un mini-jeu garde le sien de son titre à ses résultats. */
export type Sol = "ciel" | "menthe" | "peche" | "rose" | "lilas";

export interface ModuleMiniJeu {
  Tele: ComponentType<PropsMiniJeuTele>;
  Telephone: ComponentType<PropsMiniJeuTelephone>;
  /** Pour cette vue de la télé, le jeu dessine jusqu’aux bords ou n’a pas de place à céder : le rappel « Entraînement » se range
   *  dans la marge du haut au lieu de prendre 96 px à la zone sûre (1728 × 972 px). À poser dans le registre (`index.ts`) : le module lui-même n’est chargé qu’à l’affichage. */
  teleEntiere?: (vue: unknown) => boolean;
  /** Son sol à la télé : `--sol` et `--sol-vif` prennent cette couleur. `ciel` par défaut. À poser dans le registre. */
  sol?: Sol;
  /** Musique de fond à la télé, de l’intro aux résultats compris : une clé du manifeste (`outils/son`), ou un mélange joué
   *  ensemble (« musique_plateau+couche_port »). Une fonction de la vue quand le jeu fait lui-même du bruit par moments (extrait,
   *  vidéo) : `null`, la page se tait. Sans musique, les résultats ont celle du plateau. À poser dans le registre. */
  musique?: string | ((vue: unknown) => string | null);
  /** Le jeu commence sur les téléphones, pas à la télé : le « 3, 2, 1 » de l’intro le dit. À poser dans le registre. */
  departAuTelephone?: boolean;
  /** Ce que dit la voix off, vue après vue : `(vue, avant) => [{ id, dansMs?, urgente? }]`. Fonction pure, à poser dans le
   *  registre : la page l’appelle que la scène soit en 3D ou de secours. `avant` vaut `null` à la première vue reçue. Une liste
   *  non vide remplace les répliques de ce jeu encore programmées ; une liste vide ne change rien (voir `VoixDuJeu`). */
  voix?: VoixDuJeu;
  /** Rendu déclaré (information : la page de développement l’affiche). Absent = `react`. */
  rendu?: RenduDeclare;
}
