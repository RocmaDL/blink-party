// Persistance PostgreSQL via Prisma 7 (adaptateur de pilote `pg`).
import { PrismaPg } from "@prisma/adapter-pg";
import type { AlbumSouvenirs, Evenement, GenreSouvenir } from "@blink/shared";
import { ASTRES, COULEURS, type Astre, type Couleur } from "@blink/shared";
import { SOUVENIRS_MAX, type SouvenirsPartie } from "../moteur/souvenirs-moteur.js";
import type { EtatMoteur } from "../moteur/types.js";
import { PrismaClient, type Prisma } from "../generated/prisma/client.js";
import { rangFinal, statutDepuisPhase, type ImageFond, type Persistance, type ProfilAppareil, type ResumePartie } from "./interface.js";

const INSTANTANES_GARDES = 30;
/** Une partie sans activité depuis plus longtemps est considérée comme abandonnée au démarrage. */
const AGE_MAX_REPRISE_MS = 24 * 3600 * 1000;

function json(valeur: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(valeur)) as Prisma.InputJsonValue;
}

export class PersistancePrisma implements Persistance {
  private readonly prisma: PrismaClient;
  /** Écritures d’une même partie : l’une après l’autre, pour garder l’ordre des instantanés. */
  private readonly files = new Map<string, Promise<void>>();

  constructor(urlBase: string) {
    this.prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlBase }) });
  }

  private enFile(cle: string, tache: () => Promise<void>): Promise<void> {
    const precedente = this.files.get(cle) ?? Promise.resolve();
    const suite = precedente.then(tache, tache);
    const queue: Promise<void> = suite.catch(() => undefined).then(() => {
      // File vide (aucune écriture ajoutée entre-temps) : l’entrée est retirée, la Map ne grossit pas indéfiniment.
      if (this.files.get(cle) === queue) this.files.delete(cle);
    });
    this.files.set(cle, queue);
    return suite;
  }

  async profilAppareil(appareilId: string): Promise<ProfilAppareil | null> {
    const a = await this.prisma.appareil.findUnique({ where: { id: appareilId } });
    if (!a || !a.pseudo || !a.astre || !a.couleur) return null;
    if (!(ASTRES as readonly string[]).includes(a.astre) || !Object.hasOwn(COULEURS, a.couleur)) return null;
    return { pseudo: a.pseudo, astre: a.astre as Astre, couleur: a.couleur as Couleur };
  }

  async enregistrerProfil(appareilId: string, profil: ProfilAppareil): Promise<void> {
    await this.prisma.appareil.upsert({
      where: { id: appareilId },
      create: { id: appareilId, ...profil },
      update: { ...profil, vuLe: new Date() },
    });
  }

  enregistrerInstantane(etatVivant: EtatMoteur): Promise<void> {
    // Tout est calculé depuis une copie prise maintenant : l’état vivant du moteur change avant que la file n’arrive ici.
    const copie = json(etatVivant);
    const etat = copie as unknown as EtatMoteur;
    return this.enFile(etat.partieId, async () => {
      const statut = statutDepuisPhase(etat.phase);
      const existante = await this.prisma.partie.findUnique({ where: { id: etat.partieId }, select: { statut: true } });
      if (existante?.statut === "abandonnee") return;
      const donnees = {
        code: etat.code,
        statut,
        reglages: json({ dureeMinutes: etat.dureeMinutes, toursTotal: etat.toursTotal, modeTest: etat.modeTest }),
        toursTotal: etat.toursTotal,
        tourActuel: etat.tour,
        demarreLe: etat.debutPartieA ? new Date(etat.debutPartieA) : null,
        termineLe: statut === "terminee" ? new Date() : null,
      };
      await this.prisma.$transaction(async (tx) => {
        await tx.partie.upsert({ where: { id: etat.partieId }, create: { id: etat.partieId, ...donnees }, update: donnees });
        const appareils = new Set(
          etat.joueurs.flatMap((j) => (!j.estBot && j.appareilId ? [j.appareilId] : [])),
        );
        for (const appareilId of appareils) {
          await tx.appareil.upsert({ where: { id: appareilId }, create: { id: appareilId }, update: {} });
        }
        for (const j of etat.joueurs) {
          const valeurs = {
            appareilId: !j.estBot && j.appareilId ? j.appareilId : null,
            pseudo: j.pseudo,
            astre: j.astre,
            couleur: j.couleur,
            estBot: j.estBot,
            rangFinal: rangFinal(etat, j.id),
            blinks: j.blinks,
            pieces: j.pieces,
            stats: json(j.stats),
          };
          await tx.participation.upsert({
            where: { partieId_joueurId: { partieId: etat.partieId, joueurId: j.id } },
            create: { partieId: etat.partieId, joueurId: j.id, ...valeurs },
            update: valeurs,
          });
        }
        await tx.participation.deleteMany({ where: { partieId: etat.partieId, joueurId: { notIn: etat.joueurs.map((j) => j.id) } } });
        const cree = await tx.instantane.create({
          data: { partieId: etat.partieId, version: etat.version, phase: etat.phase, tour: etat.tour, etat: copie },
          select: { id: true },
        });
        const garder = statut === "terminee" ? 1 : INSTANTANES_GARDES;
        const anciens = await tx.instantane.findMany({
          where: { partieId: etat.partieId },
          orderBy: { id: "desc" },
          skip: garder,
          select: { id: true },
        });
        if (anciens.length > 0) await tx.instantane.deleteMany({ where: { id: { in: anciens.map((a) => a.id) }, NOT: { id: cree.id } } });
      });
    });
  }

  enregistrerEvenements(partieId: string, evenements: Evenement[]): Promise<void> {
    if (evenements.length === 0) return Promise.resolve();
    const donnees = evenements.map((e) => ({ partieId, tour: e.tour, type: e.type, contenu: json(e) }));
    return this.enFile(partieId, async () => {
      await this.prisma.evenement.createMany({ data: donnees });
    }).catch((e) => console.error(`[persistance] événements de la partie ${partieId} non enregistrés :`, e));
  }

  async chargerPartiesEnCours(): Promise<EtatMoteur[]> {
    const limite = new Date(Date.now() - AGE_MAX_REPRISE_MS);
    await this.prisma.partie.updateMany({
      where: { statut: { in: ["lobby", "en_cours"] }, instantanes: { none: {} } },
      data: { statut: "abandonnee" },
    });
    const parties = await this.prisma.partie.findMany({
      where: { statut: { in: ["lobby", "en_cours"] } },
      include: { instantanes: { orderBy: { id: "desc" }, take: 1 } },
    });
    const reprises: EtatMoteur[] = [];
    for (const p of parties) {
      const dernier = p.instantanes[0];
      if (!dernier || dernier.creeLe < limite) {
        await this.prisma.partie.update({ where: { id: p.id }, data: { statut: "abandonnee" } });
        continue;
      }
      reprises.push(dernier.etat as unknown as EtatMoteur);
    }
    return reprises;
  }

  async sauvegardes(partieId: string): Promise<{ heure: number; etat: EtatMoteur }[]> {
    const lignes = await this.prisma.instantane.findMany({ where: { partieId }, orderBy: { id: "asc" }, select: { etat: true, creeLe: true } });
    return lignes.map((l) => ({ heure: l.creeLe.getTime(), etat: l.etat as unknown as EtatMoteur }));
  }

  async marquerAbandonnee(partieId: string): Promise<void> {
    await this.enFile(partieId, async () => {
      await this.prisma.partie.updateMany({ where: { id: partieId, statut: { in: ["lobby", "en_cours"] } }, data: { statut: "abandonnee" } });
    });
  }

  enregistrerSouvenirs({ partieId, jeton, souvenirs }: SouvenirsPartie): Promise<void> {
    const lignes = souvenirs.map((s) => ({
      partieId,
      jeton,
      genre: s.genre,
      titre: s.titre,
      pseudo: s.auteur.pseudo,
      couleur: s.auteur.couleur,
      coeurs: s.coeurs ?? null,
      donnees: json(s.donnees) ?? {},
    }));
    // En file derrière les instantanés : la partie existe toujours avant ses souvenirs.
    return this.enFile(partieId, async () => {
      const place = SOUVENIRS_MAX - (await this.prisma.souvenir.count({ where: { partieId } }));
      if (place > 0) await this.prisma.souvenir.createMany({ data: lignes.slice(0, place) });
    });
  }

  async album(jeton: string): Promise<AlbumSouvenirs | null> {
    const lignes = await this.prisma.souvenir.findMany({
      where: { jeton },
      orderBy: { id: "asc" },
      include: { partie: { select: { code: true, creeLe: true, demarreLe: true } } },
    });
    const partie = lignes[0]?.partie;
    if (!partie) return null;
    return {
      code: partie.code,
      date: (partie.demarreLe ?? partie.creeLe).getTime(),
      souvenirs: lignes.map((l) => ({
        id: String(l.id),
        genre: l.genre as GenreSouvenir,
        titre: l.titre,
        auteur: { pseudo: l.pseudo, couleur: l.couleur as Couleur },
        ...(l.coeurs === null ? {} : { coeurs: l.coeurs }),
        donnees: l.donnees,
      })),
    };
  }

  async imageFond(id: string): Promise<ImageFond | null> {
    return this.prisma.imageFond.findUnique({ where: { id }, select: { type: true, contenu: true } });
  }

  async enregistrerImageFond(id: string, image: ImageFond): Promise<void> {
    const donnees = { type: image.type, contenu: new Uint8Array(image.contenu) };
    await this.prisma.imageFond.upsert({ where: { id }, create: { id, ...donnees }, update: donnees });
  }

  async historique(limite = 20): Promise<ResumePartie[]> {
    const parties = await this.prisma.partie.findMany({
      where: { statut: "terminee" },
      orderBy: { termineLe: "desc" },
      take: limite,
      include: { participations: { orderBy: { rangFinal: "asc" } } },
    });
    return parties.map((p) => ({
      id: p.id,
      code: p.code,
      statut: p.statut,
      toursTotal: p.toursTotal,
      tourActuel: p.tourActuel,
      creeLe: p.creeLe,
      termineLe: p.termineLe,
      classement: p.participations.map((x) => ({ pseudo: x.pseudo, rang: x.rangFinal, blinks: x.blinks, pieces: x.pieces, estBot: x.estBot })),
    }));
  }

  async verifier(): Promise<void> {
    await this.prisma.$queryRaw`SELECT 1`;
  }

  async attendre(partieId: string): Promise<void> {
    await this.files.get(partieId);
  }

  async fermer(): Promise<void> {
    await Promise.allSettled([...this.files.values()]);
    await this.prisma.$disconnect();
  }
}
