// Interfaces d’effets : ce que les modules de cases, d’événements Chaos et d’objets peuvent faire sur la partie.
// Ils décrivent un effet en appelant ces méthodes ; le moteur applique, journalise et fixe l’ordre.
import type { Evenement, IdCase, IdJoueur, IdObjet } from "@blink/shared";
import type { Alea } from "./alea.js";
import type { GraphePlateau } from "./plateau.js";
import type { Reglages } from "./reglages.js";
import type { JoueurEtat, ModifTour } from "./types.js";

type OmettreDistributif<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
/** Un événement du protocole sans son identifiant ni son tour (ajoutés par le moteur). */
export type EvenementSansId = OmettreDistributif<Evenement, "id" | "tour">;

export interface ApiEffets {
  readonly tour: number;
  readonly reglages: Reglages;
  readonly rng: Alea;
  readonly plateau: GraphePlateau;
  readonly caseBlink: IdCase;
  /** 2 pendant le Crépuscule, 1 sinon : multiplie cases bleues et rouges, péages et duels. */
  readonly facteurDuSoir: number;
  /** Vrai pendant le dernier tour de la partie : ce qui ne servirait qu’au tour suivant n’a plus de sens. */
  readonly dernierTour: boolean;

  joueur(id: IdJoueur): JoueurEtat;
  /** Joueurs qui jouent ce tour (ni retirés, ni en attente d’entrée). */
  actifs(): JoueurEtat[];
  /** Classement général courant, du 1er au dernier (Blinks, puis pièces, puis tirage du tour). */
  classement(): JoueurEtat[];
  estEnRattrapage(id: IdJoueur): boolean;
  /** « En veille » : absent depuis au moins 2 tours, non ciblable par les objets. */
  estVeille(id: IdJoueur): boolean;

  /** Ajoute des pièces ; renvoie le gain réel. */
  gagnerPieces(id: IdJoueur, n: number, raison: string): number;
  /**
   * Retire des pièces sans descendre sous 0 ; renvoie la perte réelle. Elles vont « à la banque » : elles coulent dans la
   * Citerne. Toute perte qui n’enrichit personne passe par ici, et par nulle part ailleurs.
   */
  perdrePieces(id: IdJoueur, n: number, raison: string): number;
  /** Plusieurs joueurs perdent d’un coup (`perdrePieces` dans `pertes`) : un seul versement à la Citerne, après toutes les pertes. */
  perdreEnsemble(pertes: () => void): void;
  /** Prix payé à la banque (Tournesol, Serre, Lunette) : comme `perdrePieces`, et compté dans les dépenses du joueur. */
  depenser(id: IdJoueur, prix: number, raison: string): number;
  /** Prix d’un Blink ou d’un objet : dépensé, mais il ne coule pas dans la Citerne. */
  payer(id: IdJoueur, prix: number, raison: string): number;
  /** Arrêt pile sur la Citerne : tout est pour ce joueur. */
  viderCiterne(id: IdJoueur): void;
  /** Déplace des pièces d’un joueur à un autre (borné par ce que possède le donneur) ; renvoie le montant. */
  transfererPieces(de: IdJoueur, vers: IdJoueur, n: number, raison: string): number;
  /** Donne un objet gratuit tiré au hasard ; renvoie null si l’inventaire est plein (le module décide du repli). */
  donnerObjetGratuit(id: IdJoueur, source: "cadeau" | "chaos" | "mini_jeu" | "evenement"): IdObjet | null;
  /** Prix du prochain Blink pour ce joueur (il monte avec les Blinks qu’il possède). */
  prixBlink(id: IdJoueur): number;
  transfererBlink(de: IdJoueur, vers: IdJoueur): void;
  /** Le Blink changera de place à la fin du tour du joueur (étape « case »). */
  envolerBlink(): void;
  /** Déplacement forcé appliqué après les effets de case, sans activer la case d’arrivée. */
  deplacerPlusTard(id: IdJoueur, vers: IdCase): void;
  /** Échange de positions appliqué après les effets de case. */
  echangerPlusTard(a: IdJoueur, b: IdJoueur): void;
  poserPiege(poseur: IdJoueur, caseId: IdCase, dureeTours: number): void;
  /** Le joueur est présent à la Station ce tour. */
  ouvrirStation(id: IdJoueur): void;

  evenement(e: EvenementSansId): void;
  /** Gros événement : scène de 8 s au plus. */
  scene(nom: string, dureeMs: number, donnees?: Record<string, unknown>): void;
  message(texte: string): void;
}

export interface ApiObjets extends ApiEffets {
  /** Donne cet objet (la place a été vérifiée par le module). */
  recevoirObjet(id: IdJoueur, objet: IdObjet, source: "serre"): void;
  /** Pourquoi une Graine ne peut pas être plantée sur cette case, ou null. */
  empechementPousse(caseId: IdCase | null): string | null;
  planterPousse(id: IdJoueur, caseId: IdCase): void;
  modif(id: IdJoueur): ModifTour;
  /** Vrai si l’effet passe ; faux si un Bouclier de la cible l’annule (il est alors consommé). */
  passeBouclier(cible: IdJoueur): boolean;
  /** Échange immédiat des positions (objet utilisé au début du tour, avant le déplacement). */
  echangerPositions(a: IdJoueur, b: IdJoueur): void;
}

export type { IdObjet };
