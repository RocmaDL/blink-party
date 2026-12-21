import type { ComponentType } from "react";
import type { EtatPrive, EtatPublic, JoueurPublic } from "@blink/shared";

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
  tele: "react" | "iframe";
  telephone: "react" | "iframe";
}

export interface ModuleMiniJeu {
  Tele: ComponentType<PropsMiniJeuTele>;
  Telephone: ComponentType<PropsMiniJeuTelephone>;
  /** Rendu déclaré (information : la page de développement l’affiche). Absent = `react`. */
  rendu?: RenduDeclare;
}
