import type { AlbumSouvenirs, Evenement } from "@blink/shared";
import { SOUVENIRS_MAX, type SouvenirsPartie } from "../moteur/souvenirs-moteur.js";
import type { EtatMoteur } from "../moteur/types.js";
import { rangFinal, statutDepuisPhase, type ImageFond, type Persistance, type ProfilAppareil, type ResumePartie } from "./interface.js";

interface LignePartie {
  etat: EtatMoteur;
  statut: ResumePartie["statut"];
  creeLe: Date;
  termineLe: Date | null;
}

/** Événements gardés par partie en mémoire : au-delà, les plus anciens sont oubliés (pas d’historique durable ici). */
export const EVENEMENTS_GARDES_MEMOIRE = 2000;

/** Persistance en mémoire : pour les tests et pour démarrer sans base. Rien ne survit à l’arrêt du processus. */
export class PersistanceMemoire implements Persistance {
  readonly profils = new Map<string, ProfilAppareil>();
  readonly parties = new Map<string, LignePartie>();
  readonly evenements = new Map<string, Evenement[]>();
  readonly albums = new Map<string, AlbumSouvenirs>();
  readonly images = new Map<string, ImageFond>();
  nbInstantanes = 0;
  private nbSouvenirs = 0;

  async profilAppareil(appareilId: string): Promise<ProfilAppareil | null> {
    const p = this.profils.get(appareilId);
    return p ? { ...p } : null;
  }

  async enregistrerProfil(appareilId: string, profil: ProfilAppareil): Promise<void> {
    this.profils.set(appareilId, { ...profil });
  }

  async enregistrerInstantane(etat: EtatMoteur): Promise<void> {
    this.nbInstantanes += 1;
    const copie = JSON.parse(JSON.stringify(etat)) as EtatMoteur;
    const existante = this.parties.get(etat.partieId);
    const statut = existante?.statut === "abandonnee" ? "abandonnee" : statutDepuisPhase(etat.phase);
    this.parties.set(etat.partieId, {
      etat: copie,
      statut,
      creeLe: existante?.creeLe ?? new Date(),
      termineLe: statut === "terminee" ? (existante?.termineLe ?? new Date()) : null,
    });
  }

  async enregistrerEvenements(partieId: string, evenements: Evenement[]): Promise<void> {
    const l = this.evenements.get(partieId) ?? [];
    l.push(...evenements);
    if (l.length > EVENEMENTS_GARDES_MEMOIRE) l.splice(0, l.length - EVENEMENTS_GARDES_MEMOIRE);
    this.evenements.set(partieId, l);
  }

  async chargerPartiesEnCours(): Promise<EtatMoteur[]> {
    return [...this.parties.values()]
      .filter((p) => p.statut === "lobby" || p.statut === "en_cours")
      .map((p) => JSON.parse(JSON.stringify(p.etat)) as EtatMoteur);
  }

  async marquerAbandonnee(partieId: string): Promise<void> {
    const p = this.parties.get(partieId);
    if (p && p.statut !== "terminee") p.statut = "abandonnee";
  }

  async enregistrerSouvenirs({ partieId, code, jeton, souvenirs }: SouvenirsPartie): Promise<void> {
    const partie = this.parties.get(partieId);
    const album = this.albums.get(jeton) ?? { code, date: partie?.etat.debutPartieA ?? Date.now(), souvenirs: [] };
    this.albums.set(jeton, album);
    for (const s of souvenirs.slice(0, SOUVENIRS_MAX - album.souvenirs.length)) {
      album.souvenirs.push({ ...(JSON.parse(JSON.stringify(s)) as typeof s), id: String(++this.nbSouvenirs) });
    }
  }

  async album(jeton: string): Promise<AlbumSouvenirs | null> {
    const album = this.albums.get(jeton);
    return album ? (JSON.parse(JSON.stringify(album)) as AlbumSouvenirs) : null;
  }

  async imageFond(id: string): Promise<ImageFond | null> {
    return this.images.get(id) ?? null;
  }

  async enregistrerImageFond(id: string, image: ImageFond): Promise<void> {
    this.images.set(id, image);
  }

  async historique(limite = 20): Promise<ResumePartie[]> {
    return [...this.parties.entries()]
      .filter(([, p]) => p.statut === "terminee")
      .sort((a, b) => (b[1].termineLe?.getTime() ?? 0) - (a[1].termineLe?.getTime() ?? 0))
      .slice(0, limite)
      .map(([id, p]) => ({
        id,
        code: p.etat.code,
        statut: p.statut,
        toursTotal: p.etat.toursTotal,
        tourActuel: p.etat.tour,
        creeLe: p.creeLe,
        termineLe: p.termineLe,
        classement: p.etat.joueurs.map((j) => ({
          pseudo: j.pseudo,
          rang: rangFinal(p.etat, j.id),
          blinks: j.blinks,
          pieces: j.pieces,
          estBot: j.estBot,
        })),
      }));
  }

  async verifier(): Promise<void> {}

  async attendre(_partieId: string): Promise<void> {}

  async fermer(): Promise<void> {}
}
