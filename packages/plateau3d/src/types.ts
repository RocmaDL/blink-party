import type { EtatPublic, Evenement, IdCase, IdJoueur, Plateau } from "@blink/shared";

/** Niveau de qualité graphique pour s’adapter aux navigateurs de télé. */
export type QualitePlateau3D = "haute" | "basse";

/** Props publiques du composant Plateau3D. */
export interface PropsPlateau3D {
  etat: EtatPublic;
  plateau?: Plateau;
  evenements?: Evenement[];
  onEvenementsJoues?: (ids: string[]) => void;
  cheminAssets?: string;
  qualite?: QualitePlateau3D;
  className?: string;
}

/** État d’animation de déplacement en cours pour un joueur. */
export interface AnimationDeplacementPion {
  joueurId: IdJoueur;
  /** Liste des identifiants de cases traversées (départ -> ... -> arrivée). */
  chemin: IdCase[];
  /** Heure de début (ms, horloge interne du lecteur d’événements). */
  debutMs: number;
  /** Durée d’un saut entre deux cases (ms). */
  dureePasMs: number;
  /** Placement en rosace sur la case de départ avant le saut. */
  indexDepart: number;
  totalDepart: number;
  /** Placement en rosace sur la case de destination pour éviter tout chevauchement à l’arrivée. */
  indexArrivee: number;
  totalArrivee: number;
}

/** Popup flottant de gain ou de perte de pièces au-dessus d’un pion. */
export interface PopupPiecesPion {
  id: string;
  joueurId: IdJoueur;
  delta: number;
  debutMs: number;
  dureeMs: number;
}

/** État d’animation actif du Blink principal ou d’un Blink volé. */
export interface AnimationBlinkActive {
  mode: "achete" | "deplace";
  deCase: IdCase;
  versCase?: IdCase;
  versJoueurId?: IdJoueur;
  debutMs: number;
  dureeMs: number;
}

/** Blink temporaire animé lors d’un vol de Blink entre deux joueurs. */
export interface AnimationBlinkVole {
  id: string;
  voleurId: IdJoueur;
  victimeId: IdJoueur;
  debutMs: number;
  dureeMs: number;
}

/** État temps réel calculé par le gestionnaire d’événements pour la scène 3D. */
export interface EtatAnimationsPlateau {
  /** Horloge monotone (ms) synchronisée avec la boucle de rendu. */
  horlogeMs: number;
  /** Déplacements simultanés actifs indexés par joueurId. */
  deplacements: Record<IdJoueur, AnimationDeplacementPion>;
  /** Positions forcées pendant ou juste après une étape de déplacement dans la file. */
  positionsOverride: Record<IdJoueur, IdCase>;
  /** Case Blink forcée pendant/après un blink_deplace dans la file. */
  caseBlinkOverride: IdCase | null;
  /** Popups de pièces actifs par joueurId. */
  popupsPieces: Record<IdJoueur, PopupPiecesPion>;
  /** Animation active sur le Blink principal. */
  blinkPrincipal: AnimationBlinkActive | null;
  /** Animations actives de vol de Blink. */
  blinksVoles: AnimationBlinkVole[];
  /** Instants de déclenchement de pulsation sur les cases (idCase -> horlogeMs). */
  pulsesCases: Record<IdCase, number>;
}
