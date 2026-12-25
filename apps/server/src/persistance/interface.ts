// Persistance : tout ce que le serveur écrit ou lit en base passe par cette interface.
// Deux implémentations : en mémoire (tests, démarrage sans base) et Prisma/PostgreSQL.
import type { Astre, Couleur, Evenement } from "@blink/shared";
import type { EtatMoteur } from "../moteur/types.js";

export interface ProfilAppareil {
  pseudo: string;
  astre: Astre;
  couleur: Couleur;
}

export interface ResumePartie {
  id: string;
  code: string;
  statut: "lobby" | "en_cours" | "terminee" | "abandonnee";
  toursTotal: number;
  tourActuel: number;
  creeLe: Date;
  termineLe: Date | null;
  classement: { pseudo: string; rang: number | null; blinks: number; pieces: number; estBot: boolean }[];
}

export interface Persistance {
  /** Profil préféré d’un appareil (pré-rempli au retour), ou null. */
  profilAppareil(appareilId: string): Promise<ProfilAppareil | null>;
  enregistrerProfil(appareilId: string, profil: ProfilAppareil): Promise<void>;
  /** Enregistre la partie, ses participants et un instantané de l’état du moteur. */
  enregistrerInstantane(etat: EtatMoteur): Promise<void>;
  enregistrerEvenements(partieId: string, evenements: Evenement[]): Promise<void>;
  /** Dernier instantané de chaque partie en cours (lobby ou en_cours), pour la reprise après redémarrage. */
  chargerPartiesEnCours(): Promise<EtatMoteur[]>;
  /**
   * Instantanés gardés d’une partie, du plus ancien au plus récent, avec leur heure : l’outil de secours y revient après un
   * redémarrage. Facultatif : sans lui, seules les sauvegardes faites depuis le démarrage servent.
   */
  sauvegardes?(partieId: string): Promise<{ heure: number; etat: EtatMoteur }[]>;
  marquerAbandonnee(partieId: string): Promise<void>;
  /** Historique des parties terminées, les plus récentes d’abord. */
  historique(limite?: number): Promise<ResumePartie[]>;
  /** Vérifie que la base répond (route /sante) ; lève une erreur sinon. Toujours vrai en mémoire. */
  verifier(): Promise<void>;
  /** Attend la fin des écritures en file de cette partie (instantanés et événements), sans jamais lever. */
  attendre(partieId: string): Promise<void>;
  fermer(): Promise<void>;
}

/** Statut de la partie en base selon la phase du moteur. */
export function statutDepuisPhase(phase: EtatMoteur["phase"]): "lobby" | "en_cours" | "terminee" {
  if (phase === "lobby") return "lobby";
  if (phase === "podium") return "terminee";
  return "en_cours";
}

/** Rang final d’un joueur d’après l’état du moteur (disponible une fois le bonus de fin appliqué). */
export function rangFinal(etat: EtatMoteur, joueurId: string): number | null {
  return etat.fin?.classement.find((c) => c.joueurId === joueurId)?.rang ?? null;
}
